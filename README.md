## Problem Statement

Patent agents and lawyers face significant difficulties in efficiently searching through large patent databases and need an efficient and cost effective way to be able to obtain relevant patent information is an intuitive and easy manner. 

### How the Code Addresses the Problem

My code addresses the problem as it gives agents the opportunity to use a clean UI to input whatever searches they may have and then using a TF-IDF search engine which then gets displayed neatly to the user. I chose the enhancement Hybrid Searching as I thought it would be the most realistic scenario for them to try and narrow down the scope of the search. I also chose the enhancement of Interfaces and users because I figured you need a viable implementation/interface and in a real world use case viewing past searches and logging in would be core functionalities.

## How to run the code (Assuming you have a Mac)

### Backend Setup

#### Create Virtual Environment
```bash
cd backend
python -m venv venv
```

#### Activate Virtual Environment
```bash
source venv/bin/activate


#### Install Python Dependencies
```bash
pip install -r src/requirements.txt
```

#### Start the Flask Server
```bash
cd src
python app.py
```

The server will start on `http://localhost:8081`. You should see an initial output similar to:
```
Loading patent data...
Loaded 640 patents total
Building search index...
Index built with 31799 searchable chunks
* Running on http://127.0.0.1:8081
```

### Step 2: Frontend Setup

#### Open New Terminal and Navigate to Frontend
```bash
cd frontend
```

#### Install Node.js Dependencies
```bash
npm i
```

#### Start the React Development Server
```bash
npm run dev
```

The frontend should start on `http://localhost:5173`

### Step 3: Access the Application

1. Go to `http://localhost:5173`
2. Register a new account or login(or just use it)
3. Start searching patents!
 
## Tech Stack

- React.js
- Python/Flask
- SQLAlchemy
- scikit-learn
- NumPy

## Missing fields in json patent data files were stored as empty strings so they could be searchable by other fields
