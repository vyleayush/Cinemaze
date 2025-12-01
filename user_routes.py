from flask import Blueprint, request, jsonify
from auth_routes import verify_token
from database import execute_query

user_bp = Blueprint('user', __name__)

def get_user_from_token(request):
    """Extract and verify user from token"""
    auth_header = request.headers.get('Authorization')
    if not auth_header or not auth_header.startswith('Bearer '):
        return None
    
    token = auth_header.split(' ')[1]
    payload = verify_token(token)
    return payload['id'] if payload else None

@user_bp.route('/stats', methods=['GET'])
def get_user_stats():
    """Get user statistics"""
    try:
        user_id = get_user_from_token(request)
        if not user_id:
            return jsonify({'success': False, 'message': 'Unauthorized'}), 401

        hours_result = execute_query(
            'SELECT COALESCE(SUM(duration_minutes), 0) as total_minutes FROM user_watch_history WHERE user_id = %s',
            (user_id,), fetch=True
        )
        total_hours = round(hours_result[0]['total_minutes'] / 60, 1) if hours_result else 0

        completed_result = execute_query(
            'SELECT COUNT(*) as count FROM user_completed WHERE user_id = %s',
            (user_id,), fetch=True
        )
        completed_count = completed_result[0]['count'] if completed_result else 0

        watchlist_result = execute_query(
            'SELECT COUNT(*) as count FROM user_watchlist WHERE user_id = %s',
            (user_id,), fetch=True
        )
        watchlist_count = watchlist_result[0]['count'] if watchlist_result else 0

        return jsonify({
            'success': True,
            'stats': {
                'hoursWatched': total_hours,
                'completed': completed_count,
                'watchlist': watchlist_count
            }
        }), 200

    except Exception as e:
        print(f"Stats error: {e}")
        return jsonify({'success': False, 'message': 'Server error'}), 500

@user_bp.route('/history', methods=['GET'])
def get_watch_history():
    """Get user watch history"""
    try:
        user_id = get_user_from_token(request)
        if not user_id:
            return jsonify({'success': False, 'message': 'Unauthorized'}), 401

        limit = request.args.get('limit', 20, type=int)
        
        history = execute_query(
            '''SELECT content_id, content_type, duration_minutes, watched_at 
               FROM user_watch_history 
               WHERE user_id = %s 
               ORDER BY watched_at DESC 
               LIMIT %s''',
            (user_id, limit), fetch=True
        )

        return jsonify({'success': True, 'history': history or []}), 200

    except Exception as e:
        print(f"History error: {e}")
        return jsonify({'success': False, 'message': 'Server error'}), 500

@user_bp.route('/watchlist', methods=['GET'])
def get_watchlist():
    """Get user watchlist"""
    try:
        user_id = get_user_from_token(request)
        if not user_id:
            return jsonify({'success': False, 'message': 'Unauthorized'}), 401

        watchlist = execute_query(
            '''SELECT content_id, content_type, added_at 
               FROM user_watchlist 
               WHERE user_id = %s 
               ORDER BY added_at DESC''',
            (user_id,), fetch=True
        )

        return jsonify({'success': True, 'watchlist': watchlist or []}), 200

    except Exception as e:
        print(f"Watchlist error: {e}")
        return jsonify({'success': False, 'message': 'Server error'}), 500

@user_bp.route('/watchlist/add', methods=['POST'])
def add_to_watchlist():
    """Add item to watchlist"""
    try:
        user_id = get_user_from_token(request)
        if not user_id:
            return jsonify({'success': False, 'message': 'Unauthorized'}), 401

        data = request.get_json()
        content_id = data.get('contentId')
        content_type = data.get('contentType')

        if not content_id or not content_type:
            return jsonify({'success': False, 'message': 'Invalid data'}), 400

        execute_query(
            'INSERT INTO user_watchlist (user_id, content_id, content_type) VALUES (%s, %s, %s)',
            (user_id, content_id, content_type)
        )

        return jsonify({'success': True, 'message': 'Added to watchlist'}), 200

    except Exception as e:
        print(f"Add watchlist error: {e}")
        return jsonify({'success': False, 'message': 'Already in watchlist'}), 500

@user_bp.route('/watchlist/remove', methods=['POST'])
def remove_from_watchlist():
    """Remove item from watchlist"""
    try:
        user_id = get_user_from_token(request)
        if not user_id:
            return jsonify({'success': False, 'message': 'Unauthorized'}), 401

        data = request.get_json()
        content_id = data.get('contentId')
        content_type = data.get('contentType')

        execute_query(
            'DELETE FROM user_watchlist WHERE user_id = %s AND content_id = %s AND content_type = %s',
            (user_id, content_id, content_type)
        )

        return jsonify({'success': True, 'message': 'Removed from watchlist'}), 200

    except Exception as e:
        print(f"Remove watchlist error: {e}")
        return jsonify({'success': False, 'message': 'Server error'}), 500

    @user_bp.route('/watch', methods=['POST'])
    def track_watch():
        """Track content watch"""
        try:
            user_id = get_user_from_token(request)
            if not user_id:
                return jsonify({'success': False, 'message': 'Unauthorized'}), 401

            data = request.get_json()
            content_id = data.get('contentId')
            content_type = data.get('contentType')
            duration = data.get('duration', 120)

            execute_query(
                'INSERT INTO user_watch_history (user_id, content_id, content_type, duration_minutes) VALUES (%s, %s, %s, %s)',
                (user_id, content_id, content_type, duration)
            )

            return jsonify({'success': True, 'message': 'Watch tracked'}), 200

        except Exception as e:
            print(f"Track watch error: {e}")
            return jsonify({'success': False, 'message': 'Server error'}), 500

    @user_bp.route('/complete', methods=['POST'])
    def mark_completed():
        """Mark content as completed"""
        try:
            user_id = get_user_from_token(request)
            if not user_id:
                return jsonify({'success': False, 'message': 'Unauthorized'}), 401

            data = request.get_json()
            content_id = data.get('contentId')
            content_type = data.get('contentType')

            execute_query(
                'INSERT INTO user_completed (user_id, content_id, content_type) VALUES (%s, %s, %s)',
                (user_id, content_id, content_type)
            )

            return jsonify({'success': True, 'message': 'Marked as completed'}), 200

        except Exception as e:
            print(f"Mark completed error: {e}")
            return jsonify({'success': False, 'message': 'Server error'}), 500
