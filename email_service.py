import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import random
import string

class EmailService:
    """Email service using SMTP"""
    
    # Configure your email settings here
    SMTP_SERVER = "smtp.gmail.com"  # For Gmail
    SMTP_PORT = 587
    SENDER_EMAIL = "aayush.tiwari2802@gmail.com"  # Replace with your email
    SENDER_PASSWORD = "ftov odbb dbzo ataw"  # Replace with app password
    SENDER_NAME = "Cinemaze"
    
    @staticmethod
    def generate_otp(length=6):
        """Generate random OTP"""
        return ''.join(random.choices(string.digits, k=length))
    
    @staticmethod
    def send_verification_email(to_email, otp, user_name):
        """Send verification email with OTP"""
        try:
            # Create message
            message = MIMEMultipart("alternative")
            message["Subject"] = "Verify Your Cinemaze Account"
            message["From"] = f"{EmailService.SENDER_NAME} <{EmailService.SENDER_EMAIL}>"
            message["To"] = to_email
            
            # HTML email template
            html = f"""
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body {{ font-family: 'Inter', Arial, sans-serif; background: #0f172a; margin: 0; padding: 0; }}
                    .container {{ max-width: 600px; margin: 0 auto; background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); padding: 40px; border-radius: 20px; }}
                    .logo {{ text-align: center; margin-bottom: 30px; }}
                    .logo h1 {{ color: #8b5cf6; font-size: 32px; margin: 0; }}
                    .content {{ background: rgba(255, 255, 255, 0.05); padding: 30px; border-radius: 15px; backdrop-filter: blur(10px); }}
                    .otp-box {{ background: linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%); color: white; font-size: 36px; font-weight: bold; text-align: center; padding: 20px; border-radius: 10px; margin: 20px 0; letter-spacing: 8px; }}
                    .text {{ color: #e2e8f0; line-height: 1.6; }}
                    .footer {{ text-align: center; margin-top: 30px; color: #94a3b8; font-size: 12px; }}
                    .button {{ display: inline-block; background: linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%); color: white; padding: 12px 30px; text-decoration: none; border-radius: 8px; margin: 20px 0; }}
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="logo">
                        <h1>🎬 Cinemaze</h1>
                    </div>
                    <div class="content">
                        <h2 style="color: #f1f5f9; margin-top: 0;">Welcome, {user_name}! 👋</h2>
                        <p class="text">Thank you for signing up! Please verify your email address to complete your registration.</p>
                        
                        <p class="text" style="margin-top: 25px; font-weight: 600;">Your verification code is:</p>
                        <div class="otp-box">{otp}</div>
                        
                        <p class="text">This code will expire in <strong>10 minutes</strong>.</p>
                        
                        <p class="text" style="margin-top: 25px;">If you didn't create this account, please ignore this email.</p>
                    </div>
                    <div class="footer">
                        <p>© 2025 Cinemaze. All rights reserved.</p>
                        <p>Your Ultimate Streaming Experience</p>
                    </div>
                </div>
            </body>
            </html>
            """
            
            # Attach HTML content
            part = MIMEText(html, "html")
            message.attach(part)
            
            # Send email
            with smtplib.SMTP(EmailService.SMTP_SERVER, EmailService.SMTP_PORT) as server:
                server.starttls()
                server.login(EmailService.SENDER_EMAIL, EmailService.SENDER_PASSWORD)
                server.send_message(message)
            
            print(f"✅ Verification email sent to {to_email}")
            return True
            
        except Exception as e:
            print(f"❌ Failed to send email: {e}")
            return False
    
    @staticmethod
    def send_welcome_email(to_email, user_name):
        """Send welcome email after verification"""
        try:
            message = MIMEMultipart("alternative")
            message["Subject"] = "Welcome to Cinemaze! 🎉"
            message["From"] = f"{EmailService.SENDER_NAME} <{EmailService.SENDER_EMAIL}>"
            message["To"] = to_email
            
            html = f"""
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body {{ font-family: 'Inter', Arial, sans-serif; background: #0f172a; margin: 0; padding: 0; }}
                    .container {{ max-width: 600px; margin: 0 auto; background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); padding: 40px; border-radius: 20px; }}
                    .logo {{ text-align: center; margin-bottom: 30px; }}
                    .logo h1 {{ color: #8b5cf6; font-size: 32px; margin: 0; }}
                    .content {{ background: rgba(255, 255, 255, 0.05); padding: 30px; border-radius: 15px; }}
                    .text {{ color: #e2e8f0; line-height: 1.6; }}
                    .features {{ margin: 20px 0; }}
                    .feature {{ background: rgba(139, 92, 246, 0.1); padding: 15px; margin: 10px 0; border-radius: 8px; border-left: 4px solid #8b5cf6; }}
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="logo">
                        <h1>🎬 Cinemaze</h1>
                    </div>
                    <div class="content">
                        <h2 style="color: #f1f5f9; margin-top: 0;">Welcome to Cinemaze, {user_name}! 🎉</h2>
                        <p class="text">Your email has been verified successfully! You're all set to start your streaming journey.</p>
                        
                        <div class="features">
                            <div class="feature">
                                <strong style="color: #8b5cf6;">🎥 Unlimited Content</strong>
                                <p class="text" style="margin: 5px 0 0 0; font-size: 14px;">Access thousands of movies and series</p>
                            </div>
                            <div class="feature">
                                <strong style="color: #8b5cf6;">📺 Personal Watchlist</strong>
                                <p class="text" style="margin: 5px 0 0 0; font-size: 14px;">Save your favorite content for later</p>
                            </div>
                            <div class="feature">
                                <strong style="color: #8b5cf6;">📊 Track Progress</strong>
                                <p class="text" style="margin: 5px 0 0 0; font-size: 14px;">Monitor your watch history and stats</p>
                            </div>
                        </div>
                        
                        <p class="text" style="margin-top: 25px;">Ready to start watching? Log in now and explore!</p>
                    </div>
                </div>
            </body>
            </html>
            """
            
            part = MIMEText(html, "html")
            message.attach(part)
            
            with smtplib.SMTP(EmailService.SMTP_SERVER, EmailService.SMTP_PORT) as server:
                server.starttls()
                server.login(EmailService.SENDER_EMAIL, EmailService.SENDER_PASSWORD)
                server.send_message(message)
            
            print(f"✅ Welcome email sent to {to_email}")
            return True
            
        except Exception as e:
            print(f"❌ Failed to send welcome email: {e}")
            return False
