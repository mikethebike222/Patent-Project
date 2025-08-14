# This file defines the database models for user authentication and search history
# It uses SQLAlchemy ORM to create tables for users, sessions, and search history tracking
from flask_sqlalchemy import SQLAlchemy
from datetime import datetime
import bcrypt

db = SQLAlchemy()

# User model for storing user account information and authentication
class User(db.Model):
    __tablename__ = 'users'
    
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    last_login = db.Column(db.DateTime)
    
    # Relationship to sessions
    sessions = db.relationship('Session', backref='user', lazy=True, cascade='all, delete-orphan')
    
    # Relationship to search history
    search_history = db.relationship('SearchHistory', backref='user', lazy=True, cascade='all, delete-orphan')
    
    # Hash and set password using bcrypt
    def set_password(self, password):
        salt = bcrypt.gensalt()
        self.password_hash = bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')
    
    # Check if password matches the stored hash
    def check_password(self, password):
        return bcrypt.checkpw(password.encode('utf-8'), self.password_hash.encode('utf-8'))
    
    # Convert user object to dictionary for JSON serialization
    def to_dict(self):
        return {
            'id': self.id,
            'username': self.username,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'last_login': self.last_login.isoformat() if self.last_login else None
        }

# Session model for managing user login sessions and authentication state
class Session(db.Model):
    __tablename__ = 'sessions'
    
    id = db.Column(db.String(255), primary_key=True)  # session_id
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    last_activity = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Check if session has expired based on last activity time
    def is_expired(self, hours=24):
        return (datetime.utcnow() - self.last_activity).total_seconds() > hours * 3600
    
    # Update the last activity timestamp to keep session alive
    def update_activity(self):
        self.last_activity = datetime.utcnow()
        db.session.commit()
    
    # Convert session object to dictionary for JSON serialization
    def to_dict(self):
        return {
            'session_id': self.id,
            'user_id': self.user_id,
            'created_at': self.created_at.isoformat(),
            'last_activity': self.last_activity.isoformat()
        }

# SearchHistory model for tracking user search queries and results
class SearchHistory(db.Model):
    __tablename__ = 'search_history'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    query = db.Column(db.Text, nullable=False)
    filters = db.Column(db.Text)  # JSON string of filters
    result_count = db.Column(db.Integer, default=0)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Convert search history object to dictionary for JSON serialization
    def to_dict(self):
        import json
        return {
            'id': self.id,
            'query': self.query,
            'filters': json.loads(self.filters) if self.filters else {},
            'result_count': self.result_count,
            'timestamp': self.timestamp.isoformat()
        }
