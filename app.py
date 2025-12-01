from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
from werkzeug.utils import secure_filename
from auth_routes import auth_bp
from user_routes import user_bp
from config import Config
import os
import time

# IMPORTANT: Remove static_folder parameter or set it correctly
app = Flask(__name__)
CORS(app)
app.config.from_object(Config)

# File upload configuration
UPLOAD_FOLDER = 'uploads/avatars'
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'webp'}
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = 5 * 1024 * 1024

os.makedirs(UPLOAD_FOLDER, exist_ok=True)

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

# Register blueprints
app.register_blueprint(auth_bp, url_prefix='/api/auth')
app.register_blueprint(user_bp, url_prefix='/api/user')

@app.route('/')
def index():
    """Serve main HTML file"""
    return send_from_directory('.', 'index.html')

# ADD THESE ROUTES FOR CSS AND JS
@app.route('/style.css')
def serve_css():
    """Serve CSS file"""
    return send_from_directory('.', 'style.css')

@app.route('/app.js')
def serve_js():
    """Serve JavaScript file"""
    return send_from_directory('.', 'app.js')

@app.route('/uploads/avatars/<filename>')
def uploaded_file(filename):
    """Serve uploaded avatar files"""
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)

@app.route('/api/upload/avatar', methods=['POST'])
def upload_avatar():
    """Handle profile picture upload"""
    from auth_routes import verify_token
    from database import execute_query
    
    auth_header = request.headers.get('Authorization')
    if not auth_header or not auth_header.startswith('Bearer '):
        return jsonify({'success': False, 'message': 'Unauthorized'}), 401
    
    token = auth_header.split(' ')[1]
    payload = verify_token(token)
    if not payload:
        return jsonify({'success': False, 'message': 'Invalid or expired token'}), 401
    
    user_id = payload['id']
    
    if 'avatar' not in request.files:
        return jsonify({'success': False, 'message': 'No file uploaded'}), 400
    
    file = request.files['avatar']
    
    if file.filename == '':
        return jsonify({'success': False, 'message': 'No file selected'}), 400
    
    if file and allowed_file(file.filename):
        filename = secure_filename(file.filename)
        ext = filename.rsplit('.', 1)[1].lower()
        new_filename = f"user_{user_id}_{int(time.time() * 1000)}.{ext}"
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], new_filename)
        
        file.save(filepath)
        
        avatar_url = f'/uploads/avatars/{new_filename}'
        execute_query('UPDATE users SET avatar = %s WHERE id = %s', (avatar_url, user_id))
        
        return jsonify({
            'success': True,
            'message': 'Avatar uploaded successfully',
            'avatar_url': avatar_url
        }), 200
    
    return jsonify({
        'success': False, 
        'message': 'Invalid file type. Allowed: PNG, JPG, JPEG, GIF, WEBP'
    }), 400

@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'message': 'Cinemaze API is running',
        'version': '1.0.0'
    }), 200

@app.errorhandler(404)
def not_found(error):
    """Handle 404 errors"""
    return jsonify({'success': False, 'message': 'Endpoint not found'}), 404

@app.errorhandler(500)
def internal_error(error):
    """Handle 500 errors"""
    return jsonify({'success': False, 'message': 'Internal server error'}), 500

@app.errorhandler(413)
def file_too_large(error):
    """Handle file too large error"""
    return jsonify({'success': False, 'message': 'File too large. Maximum size is 5MB'}), 413

@app.after_request
def after_request(response):
    """Add CORS headers"""
    response.headers.add('Access-Control-Allow-Origin', '*')
    response.headers.add('Access-Control-Allow-Headers', 'Content-Type,Authorization')
    response.headers.add('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS')
    return response

if __name__ == '__main__':
    print('=' * 60)
    print('🎬 CINEMAZE SERVER STARTING')
    print('=' * 60)
    print(f'📁 Upload folder: {UPLOAD_FOLDER}')
    print(f'📦 Max file size: 5MB')
    print(f'🌐 Server running on: http://localhost:5000')                                                                                       
    print(f'🔧 Debug mode: ON')
    print('=' * 60)
    app.run(debug=True, port=5000, host='0.0.0.0')
