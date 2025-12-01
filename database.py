import mysql.connector
from mysql.connector import pooling
from config import Config

db_config = {
    'host': Config.DB_HOST,
    'user': Config.DB_USER,
    'password': Config.DB_PASSWORD,
    'database': Config.DB_NAME,
    'port': Config.DB_PORT,
    'auth_plugin': 'mysql_native_password'
}

try:
    connection_pool = pooling.MySQLConnectionPool(
        pool_name="social_media_pool",
        pool_size=10,
        **db_config
    )
    print("✅ MySQL Connection Pool Created Successfully!")
except mysql.connector.Error as err:
    print(f"❌ MySQL Connection Failed: {err}")
    connection_pool = None

def get_db_connection():
    """Get a connection from the pool"""
    if connection_pool:
        return connection_pool.get_connection()
    return None

def execute_query(query, params=None, fetch=False):
    """Execute a query with optional parameters"""
    connection = get_db_connection()
    if not connection:
        raise Exception("Database connection failed")
    
    try:
        cursor = connection.cursor(dictionary=True)
        cursor.execute(query, params or ())
        
        if fetch:
            result = cursor.fetchall()
            cursor.close()
            connection.close()
            return result
        else:
            connection.commit()
            last_id = cursor.lastrowid
            cursor.close()
            connection.close()
            return last_id
    except Exception as e:
        connection.close()
        raise e
