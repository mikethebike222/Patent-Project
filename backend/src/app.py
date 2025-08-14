# Main Flask application for patent search API
from flask import Flask, request, jsonify, session
from flask_cors import CORS
import os
import glob
import json
from search_logic import build_corpus, Searcher
from db_manager import DatabaseManager
from models import db

app = Flask(__name__)
app.secret_key = 'your-secret-key-change-in-production'  # Required for sessions
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///patent_search.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

# Minimal session config for local development
app.config['SESSION_COOKIE_SECURE'] = False  # Only needed for HTTPS

# Enable CORS for local development
CORS(app, supports_credentials=True)

# Initialize database manager
db_manager = DatabaseManager(app)

# ---- Load & index once on startup ----
print("Loading patent data...")
DATA_DIR = os.path.join(os.path.dirname(__file__), "data")
patents = []

# Load all patent JSON files
for filepath in glob.glob(os.path.join(DATA_DIR, "patents_ipa*.json")):
    with open(filepath, "r", encoding="utf-8") as f:
        data = json.load(f)
        patents.extend(data)

print(f"Loaded {len(patents)} patents total")

# Build the searchable corpus
print("Building search index...")
patent_rows, doc_texts, doc_meta, pid_to_docidxs = build_corpus(patents)
searcher = Searcher(doc_texts, doc_meta)
print(f"Index built with {len(doc_texts)} searchable chunks")

@app.route("/health", methods=["GET"])
def health():
    return jsonify({"ok": True})

@app.route("/register", methods=["POST"])
# Register a new user
def register():
    try:
        data = request.get_json(force=True)
        username = data.get("username", "").strip()
        password = data.get("password", "").strip()
        
        if not username or not password:
            return jsonify({
                "success": False,
                "error": "Username and password are required"
            }), 400
        
        if len(password) < 6:
            return jsonify({
                "success": False,
                "error": "Password must be at least 6 characters long"
            }), 400
        
        result = db_manager.register_user(username, password)
        return jsonify(result), 201 if result["success"] else 400
        
    except Exception as e:
        print(f"Registration error: {e}")
        return jsonify({
            "success": False,
            "error": "Internal server error"
        }), 500

@app.route("/login", methods=["POST"])
# Login a user
def login():
    try:
        data = request.get_json(force=True)
        username = data.get("username", "").strip()
        password = data.get("password", "").strip()
        
        if not username or not password:
            return jsonify({
                "success": False,
                "error": "Username and password are required"
            }), 400
        
        result = db_manager.login_user(username, password)
        if result["success"]:
            # Set session cookie
            session["session_id"] = result["session_id"]
            session["username"] = result["username"]
        
        return jsonify(result), 200 if result["success"] else 401
        
    except Exception as e:
        print(f"Login error: {e}")
        return jsonify({
            "success": False,
            "error": "Internal server error"
        }), 500

@app.route("/logout", methods=["POST"])
# Logout a user
def logout():
    try:
        session_id = session.get("session_id")
        if session_id:
            db_manager.logout_user(session_id)
        
        # Clear session
        session.clear()
        
        return jsonify({
            "success": True,
            "message": "Logged out successfully"
        })
        
    except Exception as e:
        print(f"Logout error: {e}")
        return jsonify({
            "success": False,
            "error": "Internal server error"
        }), 500

@app.route("/user/status", methods=["GET"])
# Get current user status
def user_status():
    try:
        session_id = session.get("session_id")
        if not session_id:
            return jsonify({
                "logged_in": False,
                "username": None
            })
        
        username = db_manager.validate_session(session_id)
        if username:
            return jsonify({
                "logged_in": True,
                "username": username
            })
        else:
            # Clear invalid session
            session.clear()
            return jsonify({
                "logged_in": False,
                "username": None
            })
        
    except Exception as e:
        print(f"User status error: {e}")
        return jsonify({
            "logged_in": False,
            "username": None
        })

@app.route("/user/history", methods=["GET"])
# Get user's search history
def get_search_history():
    try:
        session_id = session.get("session_id")
        if not session_id:
            return jsonify({
                "success": False,
                "error": "Not logged in"
            }), 401
        
        result = db_manager.get_search_history(session_id)
        return jsonify(result), 200 if result["success"] else 401
        
    except Exception as e:
        print(f"Get history error: {e}")
        return jsonify({
            "success": False,
            "error": "Internal server error"
        }), 500

@app.route("/search", methods=["POST"])
# Main search endpoint that handles both standard and hybrid search
def search():
    try:
        # Parse request body
        body = request.get_json(force=True)
        
        # Extract parameters with defaults
        query = (body.get("query") or "").strip()
        return_unit = body.get("return", "any")  # "paragraph", "claim", or "any"
        top_k = int(body.get("top_k", 20))
        filters = body.get("filters") or {}
        
        # Handle case where query is empty but exact_title is provided
        if not query and not filters.get("exact_title"):
            return jsonify({
                "error": "Query cannot be empty unless exact_title filter is provided",
                "timing_ms": {"no_filters": 0, "hybrid": 0},
                "results": []
            }), 400
        
        # If only exact_title is provided, use it as the query
        if not query and filters.get("exact_title"):
            query = filters.get("exact_title")
        
        # Apply filters to get allowed patent IDs
        allowed_pids = searcher.filter_pids(filters, patent_rows)
        
        # Convert allowed PIDs to document indices
        allowed_idxs = []
        for pid in allowed_pids:
            if pid in pid_to_docidxs:
                allowed_idxs.extend(pid_to_docidxs[pid])
        
        # If hybrid search has no allowed documents, return early
        if filters and len(allowed_idxs) == 0:
            return jsonify({
                "timing_ms": {"no_filters": 0, "hybrid": 0},
                "results": [],
                "message": "No patents match the specified filters"
            })
        
        # Run the search with dual timing (both with and without filters)
        result = searcher.run_dual(
            query=query,
            top_k=top_k,
            return_unit=return_unit,
            allowed_idxs=allowed_idxs if filters else None
        )
        
        # Add metadata to response
        result["query"] = query
        result["filters_applied"] = bool(filters)
        result["total_patents_searched"] = len(allowed_pids) if filters else len(patent_rows)
        
        # Track search in user history if logged in
        session_id = session.get("session_id")
        if session_id:
            search_data = {
                "query": query,
                "filters": filters,
                "result_count": len(result.get("results", [])),
                "timing_ms": result.get("timing_ms", {})
            }
            db_manager.add_search_to_history(session_id, search_data)
        
        return jsonify(result)
        
    except ValueError as e:
        return jsonify({
            "error": f"Invalid parameter: {str(e)}",
            "timing_ms": {"no_filters": 0, "hybrid": 0},
            "results": []
        }), 400
    except Exception as e:
        print(f"Search error: {e}")
        return jsonify({
            "error": "Internal server error",
            "timing_ms": {"no_filters": 0, "hybrid": 0},
            "results": []
        }), 500

@app.route("/patent/<title>", methods=["GET"])
# Get full patent data by title
def get_patent_by_title(title):
    try:
        # URL decode the title
        import urllib.parse
        decoded_title = urllib.parse.unquote(title)
        
        # Search for the patent with the exact title
        found_patent = None
        for patent in patents:
            if patent.get("title") == decoded_title:
                found_patent = patent
                break
        
        if not found_patent:
            return jsonify({
                "error": f"Patent with title '{decoded_title}' not found"
            }), 404
        
        return jsonify({
            "success": True,
            "patent": found_patent
        })
        
    except Exception as e:
        print(f"Error retrieving patent by title: {e}")
        return jsonify({
            "error": "Internal server error"
        }), 500

@app.route("/stats", methods=["GET"])
# Get basic statistics about the loaded data
def stats():
    return jsonify({
        "total_patents": len(patent_rows),
        "total_searchable_chunks": len(doc_texts)
    })

@app.route("/", methods=["GET"])
# Root endpoint with basic API information
def index():
    return jsonify({"name": "Patent Search API", "status": "running"})

# Error handlers
@app.errorhandler(404)
# Handle 404 errors
def not_found(error):
    return jsonify({"error": "Endpoint not found"}), 404

@app.errorhandler(500)
# Handle 500 errors
def internal_error(error):
    return jsonify({"error": "Internal server error"}), 500

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8081, debug=True)