from flask import Flask, render_template, request, redirect, session, jsonify
import math

app = Flask(__name__)
app.secret_key = "hyper_local_secure_key"

# Volatile in-memory storage simulating our active databases
USER_DB = {}          # Format: { email: {"name": name, "role": role} }
ACTIVE_PROVIDERS = [] # Format: [ {"name": name, "lat": lat, "lon": lon} ]

# 1. Haversine Formula to compute spatiotemporal proximity over loopback network layers
def calculate_distance(lat1, lon1, lat2, lon2):
    R = 6371.0 # Radius of the Earth in kilometers
    
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    
    a = math.sin(dlat / 2)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    
    return R * c

# 2. Main Authentication Route (Serves the single unified gateway)
@app.route("/", methods=["GET", "POST"])
def auth_gateway():
    if request.method == "POST":
        name = request.form.get("name")
        email = request.form.get("email")
        role = request.form.get("role") # 'customer' or 'provider'
        
        # Register user session data properties
        USER_DB[email] = {"name": name, "role": role}
        session["user"] = USER_DB[email]
        
        if role == "customer":
            return redirect("/customer")
        else:
            # Seed provider into the tracking registry mapping
            ACTIVE_PROVIDERS.append({"name": name, "lat": 12.9716, "lon": 79.1595}) # Base default coordinates
            return redirect("/provider")
            
    return render_template("login.html")

# 3. Customer UI Routing Boundary
@app.route("/customer")
def customer_dashboard():
    if "user" not in session or session["user"]["role"] != "customer":
        return redirect("/")
    return render_template("customer.html", name=session["user"]["name"])

# 4. Provider UI Routing Boundary
@app.route("/provider")
def provider_portal():
    if "user" not in session or session["user"]["role"] != "provider":
        return redirect("/")
    return render_template("provider.html", name=session["user"]["name"])

if __name__ == "__main__":
    # Bind to port 8080 to match your multi-terminal execution guidelines
    app.run(debug=True, port=8080)