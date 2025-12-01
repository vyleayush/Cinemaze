from flask import Blueprint, request, jsonify
import bcrypt
import jwt
from datetime import datetime, timedelta
from config import Config
from database import execute_query
from email_service import EmailService
import re

auth_bp = Blueprint('auth', __name__)

EMAIL_REGEX = re.compile(r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$')

def generate_token(user_id, email, name):
    """Generate JWT token"""
    payload = {
        'id': user_id,
        'email': email,
        'name': name,
        'exp': datetime.utcnow() + timedelta(hours=Config.JWT_EXPIRE_HOURS)
    }
    return jwt.encode(payload, Config.JWT_SECRET, algorithm=Config.JWT_ALGORITHM)

def verify_token(token):
    """Verify JWT token"""
    try:
        payload = jwt.decode(token, Config.JWT_SECRET, algorithms=[Config.JWT_ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        return None
    except jwt.InvalidTokenError:
        return None

@auth_bp.route('/register', methods=['POST'])
def register():
    """Register new user with email verification"""
    try:
        data = request.get_json()
        
        # Validate input
        name = data.get('name', '').strip()
        email = data.get('email', '').strip().lower()
        password = data.get('password', '')
        
        if not name or len(name) < 2:
            return jsonify({'success': False, 'message': 'Name must be at least 2 characters'}), 400
        
        if not EMAIL_REGEX.match(email):
            return jsonify({'success': False, 'message': 'Invalid email format'}), 400
        
        if not password or len(password) < 6:
            return jsonify({'success': False, 'message': 'Password must be at least 6 characters'}), 400
        
        # Check if email already exists
        existing_user = execute_query(
            'SELECT id, is_verified FROM users WHERE email = %s',
            (email,),
            fetch=True
        )
        
        if existing_user:
            if existing_user[0]['is_verified']:
                return jsonify({'success': False, 'message': 'Email already registered'}), 400
            else:
                # Delete unverified account and create new
                execute_query('DELETE FROM users WHERE email = %s AND is_verified = FALSE', (email,))
        
        # Hash password
        hashed_password = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt())
        
        # Generate OTP
        otp = EmailService.generate_otp()
        expires_at = datetime.utcnow() + timedelta(minutes=10)
        
        # Create user (unverified)
        user_id = execute_query(
            '''INSERT INTO users (name, email, password, is_verified, verification_code, verification_expires) 
               VALUES (%s, %s, %s, FALSE, %s, %s)''',
            (name, email, hashed_password, otp, expires_at)
        )
        
        # Log verification attempt
        execute_query(
            'INSERT INTO email_verifications (user_id, email, verification_code, expires_at) VALUES (%s, %s, %s, %s)',
            (user_id, email, otp, expires_at)
        )
        
        # Send verification email
        email_sent = EmailService.send_verification_email(email, otp, name)
        
        if not email_sent:
            return jsonify({
                'success': False, 
                'message': 'Failed to send verification email. Please try again.'
            }), 500
        
        return jsonify({
            'success': True,
            'message': 'Account created! Please check your email for verification code.',
            'user_id': user_id,
            'email': email,
            'requires_verification': True
        }), 201
        
    except Exception as e:
        print(f"Registration error: {e}")
        return jsonify({'success': False, 'message': 'Registration failed'}), 500

@auth_bp.route('/verify-email', methods=['POST'])
def verify_email():
    """Verify email with OTP"""
    try:
        data = request.get_json()
        email = data.get('email', '').strip().lower()
        otp = data.get('otp', '').strip()
        
        if not email or not otp:
            return jsonify({'success': False, 'message': 'Email and OTP required'}), 400
        
        # Get user
        user = execute_query(
            'SELECT id, name, email, verification_code, verification_expires, is_verified FROM users WHERE email = %s',
            (email,),
            fetch=True
        )
        
        if not user:
            return jsonify({'success': False, 'message': 'User not found'}), 404
        
        user = user[0]
        
        if user['is_verified']:
            return jsonify({'success': False, 'message': 'Email already verified'}), 400
        
        # Check if OTP matches
        if user['verification_code'] != otp:
            return jsonify({'success': False, 'message': 'Invalid verification code'}), 400
        
        # Check if OTP expired
        if datetime.utcnow() > user['verification_expires']:
            return jsonify({'success': False, 'message': 'Verification code expired. Please request a new one.'}), 400
        
        # Verify user
        execute_query(
            'UPDATE users SET is_verified = TRUE, verification_code = NULL, verification_expires = NULL WHERE id = %s',
            (user['id'],)
        )
        
        # Update verification log
        execute_query(
            'UPDATE email_verifications SET verified_at = NOW() WHERE user_id = %s AND verification_code = %s',
            (user['id'], otp)
        )
        
        # Send welcome email
        EmailService.send_welcome_email(email, user['name'])
        
        # Generate token for auto-login
        token = generate_token(user['id'], user['email'], user['name'])
        
        return jsonify({
            'success': True,
            'message': 'Email verified successfully!',
            'token': token,
            'user': {
                'id': user['id'],
                'name': user['name'],
                'email': user['email'],
                'avatar': 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + user['name'],
                'plan': 'Free'
            }
        }), 200
        
    except Exception as e:
        print(f"Verification error: {e}")
        return jsonify({'success': False, 'message': 'Verification failed'}), 500

@auth_bp.route('/resend-otp', methods=['POST'])
def resend_otp():
    """Resend OTP"""
    try:
        data = request.get_json()
        email = data.get('email', '').strip().lower()
        
        if not email:
            return jsonify({'success': False, 'message': 'Email required'}), 400
        
        # Get user
        user = execute_query(
            'SELECT id, name, email, is_verified FROM users WHERE email = %s',
            (email,),
            fetch=True
        )
        
        if not user:
            return jsonify({'success': False, 'message': 'User not found'}), 404
        
        user = user[0]
        
        if user['is_verified']:
            return jsonify({'success': False, 'message': 'Email already verified'}), 400
        
        # Generate new OTP
        otp = EmailService.generate_otp()
        expires_at = datetime.utcnow() + timedelta(minutes=10)
        
        # Update user
        execute_query(
            'UPDATE users SET verification_code = %s, verification_expires = %s WHERE id = %s',
            (otp, expires_at, user['id'])
        )
        
        # Log new verification attempt
        execute_query(
            'INSERT INTO email_verifications (user_id, email, verification_code, expires_at) VALUES (%s, %s, %s, %s)',
            (user['id'], email, otp, expires_at)
        )
        
        # Send email
        email_sent = EmailService.send_verification_email(email, otp, user['name'])
        
        if not email_sent:
            return jsonify({'success': False, 'message': 'Failed to send email'}), 500
        
        return jsonify({
            'success': True,
            'message': 'New verification code sent to your email'
        }), 200
        
    except Exception as e:
        print(f"Resend OTP error: {e}")
        return jsonify({'success': False, 'message': 'Failed to resend OTP'}), 500

@auth_bp.route('/login', methods=['POST'])
def login():
    """Login user"""
    try:
        data = request.get_json()
        email = data.get('email', '').strip().lower()
        password = data.get('password', '')
        
        if not email or not password:
            return jsonify({'success': False, 'message': 'Email and password required'}), 400
        
        # Get user
        user = execute_query(
            'SELECT id, name, email, password, is_verified, avatar, plan FROM users WHERE email = %s',
            (email,),
            fetch=True
        )
        
        if not user:
            return jsonify({'success': False, 'message': 'Invalid email or password'}), 401
        
        user = user[0]
        
        # Check if email is verified
        if not user['is_verified']:
            return jsonify({
                'success': False, 
                'message': 'Please verify your email first',
                'requires_verification': True,
                'email': email
            }), 403
        
        # Verify password
        if not bcrypt.checkpw(password.encode('utf-8'), user['password'].encode('utf-8')):
            return jsonify({'success': False, 'message': 'Invalid email or password'}), 401
        
        # Generate token
        token = generate_token(user['id'], user['email'], user['name'])
        
        return jsonify({
            'success': True,
            'message': 'Login successful',
            'token': token,
            'user': {
                'id': user['id'],
                'name': user['name'],
                'email': user['email'],
                'avatar': user['avatar'] or 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + user['name'],
                'plan': user['plan'] or 'Free'
            }
        }), 200
        
    except Exception as e:
        print(f"Login error: {e}")
        return jsonify({'success': False, 'message': 'Login failed'}), 500

@auth_bp.route('/me', methods=['GET'])
def get_current_user():
    """Get current user info"""
    try:
        auth_header = request.headers.get('Authorization')
        if not auth_header or not auth_header.startswith('Bearer '):
            return jsonify({'success': False, 'message': 'Unauthorized'}), 401
        
        token = auth_header.split(' ')[1]
        payload = verify_token(token)
        
        if not payload:
            return jsonify({'success': False, 'message': 'Invalid or expired token'}), 401
        
        user = execute_query(
            'SELECT id, name, email, avatar, plan FROM users WHERE id = %s',
            (payload['id'],),
            fetch=True
        )
        
        if not user:
            return jsonify({'success': False, 'message': 'User not found'}), 404
        
        user = user[0]
        
        return jsonify({
            'success': True,
            'user': {
                'id': user['id'],
                'name': user['name'],
                'email': user['email'],
                'avatar': user['avatar'] or 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + user['name'],
                'plan': user['plan'] or 'Free'
            }
        }), 200
        
    except Exception as e:
        print(f"Get user error: {e}")
        return jsonify({'success': False, 'message': 'Failed to get user'}), 500
