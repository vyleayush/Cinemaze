import os
from dotenv import load_dotenv

load_dotenv()

class Config:
    # Database
    DB_HOST = os.getenv('DB_HOST', 'localhost')
    DB_USER = os.getenv('DB_USER', 'root')
    DB_PASSWORD = os.getenv('DB_PASSWORD', 'admin')
    DB_NAME = os.getenv('DB_NAME', 'cinemaze_db')
    DB_PORT = int(os.getenv('DB_PORT', 3306))
    
    # JWT
    JWT_SECRET = os.getenv('JWT_SECRET', 'c8f3a9e1b6d2f7a4c9e5b1d8f3a6c2e9b5d1f8a3c6e2b9d5f1a8c4e7b2d9f5a1')
    JWT_ALGORITHM = 'HS256'
    JWT_EXPIRE_HOURS = 168
    
    # Server
    PORT = int(os.getenv('PORT', 5000))
    DEBUG = os.getenv('DEBUG', 'True') == 'True'
    HOST = os.getenv('HOST', '0.0.0.0')
    
    # Upload
    MAX_CONTENT_LENGTH = 100 * 1024 * 1024
    UPLOAD_FOLDER = 'uploads'
    ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'webp', 'mp4', 'mov', 'avi'}
    
    # Security
    SECRET_KEY = os.getenv('SECRET_KEY', 'social-flask-secret-2025')
