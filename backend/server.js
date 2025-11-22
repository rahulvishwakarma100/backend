// ✅ Import Dependencies
const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

// ✅ Initialize App
const app = express();
app.use(cors());
app.use(express.json());

// ✅ Ensure uploads folder exists
const uploadPath = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadPath)) {
  fs.mkdirSync(uploadPath, { recursive: true });
  console.log("📁 'uploads' folder created automatically!");
}

// ✅ File Upload Setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadPath),
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + "-" + file.originalname.replace(/\s+/g, "_");
    cb(null, uniqueName);
  },
});
const upload = multer({ storage });

// ✅ Serve uploaded files publicly
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ✅ MySQL Connection
const db = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "",
  database: "projectdb",
});

db.connect((err) => {
  if (err) console.error("❌ MySQL Connection Error:", err);
  else console.log("✅ MySQL Connected Successfully!");
});

// ✅ Auto Create Users Table
db.query(
  `
  CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100),
    username VARCHAR(100),
    email VARCHAR(150) UNIQUE,
    password VARCHAR(255),
    mobile VARCHAR(20),
    user_state VARCHAR(100),
    city VARCHAR(100),
    pincode VARCHAR(20),
    gender VARCHAR(50),
    marital_status VARCHAR(50),
    age VARCHAR(10),
    height VARCHAR(10),
    weight VARCHAR(10),
    color VARCHAR(50),
    diet VARCHAR(50),
    disability VARCHAR(100),
    blood_group VARCHAR(10),
    education VARCHAR(150),
    education_detail VARCHAR(255),
    profession VARCHAR(150),
    occupation VARCHAR(150),
    occupation_detail VARCHAR(255),
    income VARCHAR(100),
    father_name VARCHAR(100),
    father_occupation VARCHAR(100),
    mother_name VARCHAR(100),
    mother_occupation VARCHAR(100),
    married_brothers VARCHAR(10),
    unmarried_brothers VARCHAR(10),
    married_sisters VARCHAR(10),
    unmarried_sisters VARCHAR(10),
    maternal_uncle_name VARCHAR(100),
    maternal_uncle_gotra VARCHAR(100),
    gotra VARCHAR(100),
    subcaste VARCHAR(100),
    mother_tongue VARCHAR(100),
    dob VARCHAR(50),
    tob VARCHAR(50),
    pob VARCHAR(100),
    zodiac VARCHAR(50),
    manglik VARCHAR(50),
    nakshatra VARCHAR(50),
    house VARCHAR(100),
    car VARCHAR(100),
    profile_created_by VARCHAR(100),
    country VARCHAR(100),
    town VARCHAR(100),
    whatsapp VARCHAR(20),
    father_contact VARCHAR(20),
    email_contact VARCHAR(150),
    present_address TEXT,
    permanent_address TEXT,
    image VARCHAR(255),
    status ENUM('Active','Inactive') DEFAULT 'Active',
    can_chat TINYINT(1) DEFAULT 1,
    can_call TINYINT(1) DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )
`,
  (err) => {
    if (err) console.error("❌ Table Creation Error:", err);
    else console.log("✅ Users Table Ready!");
  }
);

// ✅ Register or Update User API (With Image Upload)
app.post("/register-step", upload.single("image"), (req, res) => {
  let data = req.body;

  // ✅ Fix field names to match database
  if (data.fullName) {
    data.full_name = data.fullName;
    delete data.fullName;
  }
  if (data.state) {
    data.user_state = data.state;
    delete data.state;
  }
  if (data.phone) {
    data.mobile = data.phone;
    delete data.phone;
  }

  if (req.file) {
    data.image = `/uploads/${req.file.filename}`;
  }

  if (data.id) {
    const userId = data.id;
    delete data.id;
    const fields = Object.keys(data)
      .map((key) => `${key} = ?`)
      .join(", ");
    const values = Object.values(data);

    db.query(
      `UPDATE users SET ${fields} WHERE id = ?`,
      [...values, userId],
      (err) => {
        if (err) {
          console.error("❌ Update Error:", err);
          return res.json({ success: false, message: "Update failed!" });
        }
        res.json({ success: true, id: userId });
      }
    );
  } else {
    db.query("INSERT INTO users SET ?", data, (err, result) => {
      if (err) {
        console.error("❌ Insert Error:", err);
        return res.json({ success: false, message: "Insert failed!" });
      }
      res.json({ success: true, id: result.insertId });
    });
  }
});

// ✅ Login API
app.post("/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.json({ success: false, message: "Email aur password zaroori hai!" });

  db.query(
    "SELECT * FROM users WHERE email = ? AND password = ?",
    [email, password],
    (err, results) => {
      if (err) return res.json({ success: false, message: "Database error!" });

      if (results.length > 0) {
        const user = results[0];
        res.json({
          success: true,
          user: { ...user, canChat: !!user.can_chat, canCall: !!user.can_call },
        });
      } else {
        res.json({ success: false, message: "Invalid email or password!" });
      }
    }
  );
});

// ✅ Get All Users
app.get("/getAllUsers", (req, res) => {
  const sql = `
    SELECT 
      id, full_name AS fullName, email, user_state AS state, city, gender,
      status, can_chat AS canChat, can_call AS canCall, image, mobile
    FROM users
  `;
  db.query(sql, (err, result) => {
    if (err) return res.json({ success: false, message: "DB Error", err });
    res.json({ success: true, users: result });
  });
});

// ✅ Get Only Active Users
app.get("/getActiveUsers", (req, res) => {
  const sql = `
    SELECT 
      id, full_name AS fullName, email, user_state AS state, city, gender,
      can_chat AS canChat, can_call AS canCall, status, image
    FROM users WHERE status = 'Active'
  `;
  db.query(sql, (err, result) => {
    if (err) return res.json({ success: false, error: err });
    res.json({ success: true, users: result });
  });
});

// ✅ Check Chat/Call Permission
app.get("/api/check-permission/:id", (req, res) => {
  const userId = req.params.id;
  const sql = "SELECT can_chat AS canChat, can_call AS canCall FROM users WHERE id = ?";
  db.query(sql, [userId], (err, result) => {
    if (err) return res.status(500).json({ success: false, message: "DB Error" });
    if (result.length > 0) res.json({ success: true, user: result[0] });
    else res.json({ success: false, message: "User not found" });
  });
});

// ✅ Update Both Permissions
app.post("/update-permission", (req, res) => {
  const { id, canChat, canCall } = req.body;
  if (!id) return res.json({ success: false, message: "User ID required" });

  const sql = "UPDATE users SET can_chat = ?, can_call = ? WHERE id = ?";
  db.query(sql, [canChat ? 1 : 0, canCall ? 1 : 0, id], (err) => {
    if (err) return res.json({ success: false, message: "Database error" });
    res.json({ success: true, message: "Permissions updated successfully!" });
  });
});

// ✅ Update Single Permission
app.post("/updatePermission", (req, res) => {
  const { id, field, value } = req.body;
  if (!id || !field)
    return res.json({ success: false, message: "Missing parameters" });

  const validFields = ["can_chat", "can_call"];
  if (!validFields.includes(field))
    return res.json({ success: false, message: "Invalid field!" });

  const sql = `UPDATE users SET ${field} = ? WHERE id = ?`;
  db.query(sql, [value ? 1 : 0, id], (err) => {
    if (err) return res.json({ success: false, message: "Database error" });
    res.json({ success: true, message: `${field} updated successfully!` });
  });
});

// ✅ Get Full User Detail
app.get("/api/user/:id", (req, res) => {
  const userId = req.params.id;
  db.query("SELECT * FROM users WHERE id = ?", [userId], (err, result) => {
    if (err) return res.json({ success: false, message: "DB Error", err });
    if (result.length === 0)
      return res.json({ success: false, message: "User not found" });
    res.json({ success: true, user: result[0] });
  });
});

// ✅ Get User Summary (for Settings)
app.post("/getUserSummary", (req, res) => {
  const { email } = req.body;
  if (!email) return res.json({ success: false, message: "Email required" });

  const sql = `
    SELECT 
      id, full_name AS name, email, gender, user_state AS state, city,
      status, can_chat AS canChat, can_call AS canCall, image
    FROM users WHERE email = ?
  `;
  db.query(sql, [email], (err, result) => {
    if (err) return res.json({ success: false, message: "DB error", err });
    if (result.length === 0)
      return res.json({ success: false, message: "User not found" });
    res.json({ success: true, user: result[0] });
  });
});

// ✅ Get Full Data (for MyProfile)
app.post("/getUserData", (req, res) => {
  const { email } = req.body;
  if (!email) return res.json({ success: false, message: "Email is required" });

  db.query("SELECT * FROM users WHERE email = ?", [email], (err, result) => {
    if (err) return res.json({ success: false, message: "Database error", err });
    if (result.length === 0)
      return res.json({ success: false, message: "User not found" });
    res.json({ success: true, user: result[0] });
  });
});

// ✅ Delete User API
app.delete("/api/delete-user/:id", (req, res) => {
  const userId = req.params.id;
  db.query("DELETE FROM users WHERE id = ?", [userId], (err, result) => {
    if (err) {
      console.error("❌ Delete Error:", err);
      return res.json({ success: false, message: "Delete failed" });
    }
    if (result.affectedRows === 0)
      return res.json({ success: false, message: "User not found" });
    res.json({ success: true, message: "User deleted successfully" });
  });
});


// ✅ Start Server
app.listen(5000, () =>
  console.log("🚀 Server running on http://localhost:5000")
);
