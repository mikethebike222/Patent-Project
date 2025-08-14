import { useState, useRef } from 'react'
import './App.css'
import Search from './components/Search'
import Auth from './components/Auth'
import SearchHistory from './components/SearchHistory'

const App = () => {
  // State for current logged in user (null if not logged in)
  const [user, setUser] = useState(null)
  
  // Reference to the Search component for programmatic access
  const searchRef = useRef()

  // Handle authentication state changes from Auth component
  const handleAuthChange = (username) => {
    setUser(username)
  }

  // Handle search requests from SearchHistory component
  const handleSearchFromHistory = (searchData) => {
    if (searchRef.current) {
      searchRef.current.handleSearch(searchData)
    }
  }

  return (
    <div className="app">
      {/* Authentication component - always visible */}
      <Auth onAuthChange={handleAuthChange} />
      
      {/* Search history - only shown when user is logged in */}
      {user && <SearchHistory onSearchFromHistory={handleSearchFromHistory} />}
      
      {/* Main search component with ref for programmatic access */}
      <Search ref={searchRef} user={user} onSearchFromHistory={handleSearchFromHistory} />
    </div>
  )
}

export default App
