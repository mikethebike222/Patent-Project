# Database manager for handling user authentication and search history with SQLAlchemy
import secrets
import json
from datetime import datetime, timedelta
from models import db, User, Session, SearchHistory

# Database manager for handling user authentication and search history
class DatabaseManager:
    # Initialize database manager with Flask app
    def __init__(self, app):
        self.app = app
        db.init_app(app)
        
        with app.app_context():
            db.create_all()
    
    # Register a new user
    def register_user(self, username: str, password: str) -> dict:
        try:
            # Check if user already exists
            existing_user = User.query.filter_by(username=username).first()
            if existing_user:
                return {
                    "success": False,
                    "error": "Username already exists"
                }
            
            # Create new user
            user = User(username=username)
            user.set_password(password)
            
            db.session.add(user)
            db.session.commit()
            
            return {
                "success": True,
                "message": "User registered successfully"
            }
            
        except Exception as e:
            db.session.rollback()
            return {
                "success": False,
                "error": f"Registration failed: {str(e)}"
            }
    
    # Login a user and create session
    def login_user(self, username: str, password: str) -> dict:
        try:
            # Find user
            user = User.query.filter_by(username=username).first()
            if not user or not user.check_password(password):
                return {
                    "success": False,
                    "error": "Invalid username or password"
                }
            
            # Update last login
            user.last_login = datetime.utcnow()
            
            # Generate session ID
            session_id = secrets.token_urlsafe(32)
            
            # Create session
            session = Session(id=session_id, user_id=user.id)
            db.session.add(session)
            db.session.commit()
            
            return {
                "success": True,
                "username": user.username,
                "session_id": session_id
            }
            
        except Exception as e:
            db.session.rollback()
            return {
                "success": False,
                "error": f"Login failed: {str(e)}"
            }
    
    # Logout user by removing session
    def logout_user(self, session_id: str) -> dict:
        try:
            session = Session.query.get(session_id)
            if session:
                db.session.delete(session)
                db.session.commit()
                return {
                    "success": True,
                    "message": "Logged out successfully"
                }
            return {
                "success": False,
                "error": "Invalid session"
            }
            
        except Exception as e:
            db.session.rollback()
            return {
                "success": False,
                "error": f"Logout failed: {str(e)}"
            }
    
    # Validate session and return username if valid
    def validate_session(self, session_id: str) -> str:
        try:
            session = Session.query.get(session_id)
            if not session:
                return None
            
            # Check if session is expired
            if session.is_expired():
                db.session.delete(session)
                db.session.commit()
                return None
            
            # Update last activity
            session.update_activity()
            
            return session.user.username
            
        except Exception as e:
            return None
    
    # Add a search to user's history
    def add_search_to_history(self, session_id: str, search_data: dict) -> dict:
        try:
            username = self.validate_session(session_id)
            if not username:
                return {
                    "success": False,
                    "error": "Invalid session"
                }
            
            # Get user
            user = User.query.filter_by(username=username).first()
            if not user:
                return {
                    "success": False,
                    "error": "User not found"
                }
            
            # Create search history entry
            search_entry = SearchHistory(
                user_id=user.id,
                query=search_data.get("query", ""),
                filters=json.dumps(search_data.get("filters", {})),
                result_count=search_data.get("result_count", 0)
            )
            
            db.session.add(search_entry)
            db.session.commit()
            
            # Keep only last 20 searches per user
            self._cleanup_old_searches(user.id)
            
            return {
                "success": True,
                "message": "Search added to history"
            }
            
        except Exception as e:
            db.session.rollback()
            return {
                "success": False,
                "error": f"Failed to add search to history: {str(e)}"
            }
    
    # Get user's search history
    def get_search_history(self, session_id: str) -> dict:
        try:
            username = self.validate_session(session_id)
            if not username:
                return {
                    "success": False,
                    "error": "Invalid session"
                }
            
            # Get user
            user = User.query.filter_by(username=username).first()
            if not user:
                return {
                    "success": False,
                    "error": "User not found"
                }
            
            # Get search history (last 10 entries) using session query to avoid name collision with column 'query'
            history = db.session.query(SearchHistory)\
                .filter_by(user_id=user.id)\
                .order_by(SearchHistory.timestamp.desc())\
                .limit(10)\
                .all()
            
            history_data = [entry.to_dict() for entry in history]
            
            return {
                "success": True,
                "history": history_data,
                "total_searches": len(history_data)
            }
            
        except Exception as e:
            return {
                "success": False,
                "error": f"Failed to get search history: {str(e)}"
            }
    
    # Keep only last 20 searches for a user
    def _cleanup_old_searches(self, user_id: int):
        try:
            # Get all searches for user, ordered by timestamp (avoid Model.query due to column name 'query')
            searches = db.session.query(SearchHistory)\
                .filter_by(user_id=user_id)\
                .order_by(SearchHistory.timestamp.desc())\
                .all()
            
            # Delete searches beyond the 20th
            if len(searches) > 20:
                searches_to_delete = searches[20:]
                for search in searches_to_delete:
                    db.session.delete(search)
                db.session.commit()
                
        except Exception as e:
            db.session.rollback()
    
    # Remove expired sessions
    def cleanup_expired_sessions(self):
        try:
            expired_sessions = Session.query.filter(
                Session.last_activity < (datetime.utcnow() - timedelta(hours=24))
            ).all()
            
            for session in expired_sessions:
                db.session.delete(session)
            
            if expired_sessions:
                db.session.commit()
                print(f"Cleaned up {len(expired_sessions)} expired sessions")
                
        except Exception as e:
            db.session.rollback()
    
    # Get system statistics 
    def get_stats(self) -> dict:
        try:
            from sqlalchemy import func, select

            total_users = db.session.execute(select(func.count(User.id))).scalar() or 0
            active_sessions = db.session.execute(select(func.count(Session.id))).scalar() or 0
            total_searches = db.session.execute(select(func.count(SearchHistory.id))).scalar() or 0

            return {
                "total_users": int(total_users),
                "active_sessions": int(active_sessions),
                "total_searches": int(total_searches)
            }

        except Exception as e:
            return {
                "total_users": 0,
                "active_sessions": 0,
                "total_searches": 0,
                "error": str(e)
            }
