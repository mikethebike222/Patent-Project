import { useState, useEffect } from "react"
import "./Auth.css"

const Auth = ({ onAuthChange }) => {

    // State to toggle between login and register forms
    const [isLogin, setIsLogin] = useState(true)

    // Form input values
    const [username, setUsername] = useState("")
    const [password, setPassword] = useState("")

    // Error message display
    const [error, setError] = useState("")
    
    // Message type for styling (error or success)
    const [messageType, setMessageType] = useState("error") // "error" or "success"

    // Loading state for form submission
    const [loading, setLoading] = useState(false)

    // Current logged in user (null if not logged in)
    const [user, setUser] = useState(null)

    // Controls visibility of the auth modal
    const [showModal, setShowModal] = useState(false)



    // Check if user is already logged in when component mounts
    useEffect(() => {
        checkUserStatus()
    }, [])

    // Check if user is currently logged in by calling the backend status endpoint
    const checkUserStatus = async () => {
        try {
            const response = await fetch("/user/status", {
                credentials: "include" // Include cookies for session authentication
            })
            const data = await response.json()
            
            if (data.logged_in) {
                setUser(data.username)
                onAuthChange(data.username) // Notify parent component of user login
            }
        } catch (error) {
            console.error("Error checking user status:", error)
        }
    }

    // Handle form submission for both login and register
    const handleSubmit = async (e) => {
        e.preventDefault() // Prevent default form submission
        setError("") // Clear any previous errors
        setLoading(true) // Show loading state

        try {
            // Choose endpoint based on whether user is logging in or registering
            const endpoint = isLogin ? "/login" : "/register"
            const response = await fetch(`${endpoint}`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                credentials: "include", // Include cookies for session management
                body: JSON.stringify({ username, password }),
            })

            const data = await response.json()

            if (data.success) {
                if (isLogin) {
                    // Login successful - update user state and close modal
                    setUser(data.username)
                    onAuthChange(data.username) // Notify parent component
                    setShowModal(false)
                } else {
                    // Registration successful so switch to login form
                    setIsLogin(true)
                    setError("Registration successful! Please log in.")
                    setMessageType("success")
                }
                // Clear form inputs
                setUsername("")
                setPassword("")
            } else {
                // Show error message from server or default error
                setError(data.error || "An error occurred")
                setMessageType("error")
            }
        } catch (error) {
            // Handle network or other errors
            setError("Network error. Please try again.")
            setMessageType("error")
        } finally {
            setLoading(false) // Always stop loading regardless of success/failure
        }
    };

    // Handle user logout by calling the backend logout endpoint
    const handleLogout = async () => {
        try {
            const response = await fetch("/logout", {
                method: "POST",
                credentials: "include", // Include cookies for session cleanup
            })

            if (response.ok) {
                setUser(null) // Clear user state
                onAuthChange(null) // Notify parent component of logout
                setShowModal(false) // Close the modal
            }
        } catch (error) {
            console.error("Logout error:", error)
        }
    }

    // Open the authentication modal and reset form state
    const openModal = () => {
        setShowModal(true) // Show the modal
        setError("") // Clear any error messages
        setUsername("") // Clear username input
        setPassword("") // Clear password input
    }

    // Close the authentication modal and reset to login form
    const closeModal = () => {
        setShowModal(false) // Hide the modal
        setError("") // Clear any error messages
        setMessageType("error") // Reset message type
        setIsLogin(true) // Reset to login form (not register)
    }

    return (
        <>
            <div className="auth-button-container">
                <button 
                    className="auth-status-button"
                    onClick={user ? openModal : openModal}>
                    {user ? `Signed in as ${user}` : "Login"}
                </button>
            </div>

            {showModal && (
                <div className="auth-modal-overlay" onClick={closeModal}>
                    <div className="auth-modal-content" onClick={(e) => e.stopPropagation()}>
                        <div className="auth-modal-header">
                            <h2>{user ? "Account" : (isLogin ? "Login" : "Register")}</h2>
                            <button className="auth-modal-close" onClick={closeModal}>×</button>
                        </div>
                        
                        {user ? (
                            // Logged in view
                            <div className="auth-modal-body">
                                <p className="auth-welcome">Welcome, <strong>{user}</strong>!</p>
                                <button 
                                    className="auth-button logout" 
                                    onClick={handleLogout}
                                >
                                    Logout
                                </button>
                            </div>
                        ) : (
                            // Login/Register form
                            <div className="auth-modal-body">
                                {error && <div className={`auth-${messageType}`}>{error}</div>}
                                
                                <form onSubmit={handleSubmit}>
                                    <div className="auth-field">
                                        <label htmlFor="username">Username:</label>
                                        <input
                                            type="text"
                                            id="username"
                                            value={username}
                                            onChange={(e) => setUsername(e.target.value)}
                                            required
                                            disabled={loading}
                                        />
                                    </div>
                                    
                                    <div className="auth-field">
                                        <label htmlFor="password">Password:</label>
                                        <input
                                            type="password"
                                            id="password"
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            required
                                            disabled={loading}
                                        />
                                    </div>
                                    
                                    <button 
                                        type="submit" 
                                        className="auth-button primary"
                                        disabled={loading}
                                    >
                                        {loading ? "Loading..." : (isLogin ? "Login" : "Register")}
                                    </button>
                                </form>
                                
                                <div className="auth-switch">
                                    <button 
                                        className="auth-link"
                                        onClick={() => {
                                            setIsLogin(!isLogin)
                                            setError("")
                                        }}
                                        disabled={loading}
                                    >
                                        {isLogin ? "Need an account? Register" : "Have an account? Login"}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </>
    );
};

export default Auth
