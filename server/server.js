// server.js
import express from "express";
import cors from "cors";
import multer from "multer";
import path from "path";
import { promises as fs } from "fs";
import connectToDB from "./database/db.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import helmet from "helmet";

const app = express();

// === SECURITY: HELMET + CUSTOM CSP TO ALLOW /faces ===
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "http://localhost:8081"], // ALLOW /faces images
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
      },
    },
    crossOriginResourcePolicy: { policy: "cross-origin" },
    crossOriginEmbedderPolicy: false,
  })
);

// === CORS: ALLOW IMAGES FROM FRONTEND ===
app.use(
  cors({
    origin: ["http://localhost:3000", "http://localhost:5173"],
    credentials: true,
  })
);

// === JSON + LIMIT ===
app.use(express.json({ limit: "10mb" }));

// === SERVE IMAGES WITH PROPER HEADERS ===
app.use(
  "/faces",
  (req, res, next) => {
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    res.setHeader("Access-Control-Allow-Origin", "*");
    next();
  },
  express.static("faces")
);

// === MULTER CONFIG ===
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "faces/"),
  filename: (req, file, cb) => {
    const uniqueName = `${
      file.originalname.split(".")[0]
    }-${Date.now()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    file.mimetype.startsWith("image/")
      ? cb(null, true)
      : cb(new Error("Only images!"));
  },
});

// JWT Secret
const JWT_SECRET = process.env.JWT_SECRET || "your-super-secret-jwt-key-2025";

// ========================================
// === ADMIN LOGIN ===
// ========================================
app.post("/api/auth/admin-login", async (req, res) => {
  const db = await connectToDB();
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password required" });
  }

  try {
    const [admins] = await db.query("SELECT * FROM admins WHERE email = ?", [
      email,
    ]);
    if (admins.length === 0) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const admin = admins[0];
    const isMatch = await bcrypt.compare(password, admin.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = jwt.sign(
      { id: admin.id, email: admin.email, role: "admin" },
      JWT_SECRET,
      { expiresIn: "8h" }
    );

    res.json({ token, message: "Login successful" });
  } catch (err) {
    console.error("Admin login error:", err.message);
    res.status(500).json({ message: "Server error" });
  }
});

// === AUTH MIDDLEWARE ===
const authenticateAdmin = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({ message: "No token provided" });
  }

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.admin = decoded;
    next();
  } catch (err) {
    res.status(401).json({ message: "Invalid or expired token" });
  }
};

// ========================================
// === PROTECTED ADMIN ROUTES ===
// ========================================
app.get("/api/admin/users", authenticateAdmin, async (req, res) => {
  const db = await connectToDB();
  try {
    const [users] = await db.query(`
      SELECT u.id, u.name, u.email, u.photo_path, u.role,
             s.useID, s.first_name, s.last_name,
             st.position, st.department
      FROM users u
      LEFT JOIN students s ON u.id = s.user_id
      LEFT JOIN staff st ON u.id = st.user_id
      ORDER BY u.id DESC
    `);
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch users" });
  }
});

// ========================================
// === USERS CRUD (STUDENT + STAFF) ===
// ========================================

// === ADD STUDENT ===
app.post("/api/users/student", upload.single("photo"), async (req, res) => {
  const db = await connectToDB();
  const {
    first_name,
    middle_name,
    last_name,
    gender,
    dob,
    year_level,
    civil_status,
    contact_num,
    province,
    city,
    brgy,
  } = req.body;

  if (
    !first_name ||
    !last_name ||
    !gender ||
    !dob ||
    !province ||
    !city ||
    !brgy
  ) {
    return res.status(400).json({ error: "Required fields missing" });
  }

  const photo_path = req.file ? `/faces/${req.file.filename}` : null;
  const name = `${first_name} ${middle_name || ""} ${last_name}`.trim();

  try {
    await db.beginTransaction();

    const [userRes] = await db.query(
      "INSERT INTO users (name, photo_path, role) VALUES (?, ?, 'student')",
      [name, photo_path]
    );
    const userId = userRes.insertId;

    await db.query(
      `INSERT INTO students 
       (user_id, useID, first_name, middle_name, last_name, gender, dob, year_level, civil_status, contact_num, province, city, brgy)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        userId,
        first_name,
        middle_name || null,
        last_name,
        gender,
        dob,
        year_level || null,
        civil_status,
        contact_num,
        province,
        city,
        brgy,
      ]
    );

    await db.commit();
    res.status(201).json({ useID: userId, photo_path });
  } catch (err) {
    await db.rollback();
    console.error("Add student error:", err.message);
    res
      .status(500)
      .json({ error: "Failed to add student", details: err.message });
  }
});

// === ADD STAFF ===
app.post("/api/users/staff", upload.single("photo"), async (req, res) => {
  const db = await connectToDB();
  const { name, email, position, department } = req.body;

  if (!name || !position || !department) {
    return res
      .status(400)
      .json({ error: "Name, position, and department required" });
  }

  const photo_path = req.file ? `/faces/${req.file.filename}` : null;

  try {
    await db.beginTransaction();

    const [userRes] = await db.query(
      "INSERT INTO users (name, email, photo_path, role) VALUES (?, ?, ?, 'staff')",
      [name, email || null, photo_path]
    );
    const userId = userRes.insertId;

    await db.query(
      "INSERT INTO staff (user_id, position, department) VALUES (?, ?, ?)",
      [userId, position, department]
    );

    await db.commit();
    res.status(201).json({ id: userId, photo_path });
  } catch (err) {
    await db.rollback();
    console.error("Add staff error:", err.message);
    res
      .status(500)
      .json({ error: "Failed to add staff", details: err.message });
  }
});

// === GET ALL USERS ===
// === GET ALL USERS ===
app.get("/api/users", async (req, res) => {
  const db = await connectToDB();
  try {
    const [users] = await db.query(`
      SELECT 
        u.id, 
        u.name, 
        u.email, 
        u.photo_path, 
        u.role,
        -- STUDENT FIELDS
        s.useID, 
        s.first_name, 
        s.middle_name, 
        s.last_name, 
        s.year_level,

        -- STAFF FIELDS
        st.position, 
        st.department
      FROM users u
      LEFT JOIN students s ON u.id = s.user_id
      LEFT JOIN staff st ON u.id = st.user_id
      WHERE u.photo_path IS NOT NULL
      ORDER BY u.id DESC
    `);
    res.json(users);
  } catch (err) {
    console.error("Fetch users error:", err.message);
    res.status(500).json({ error: "Failed to fetch users" });
  }
});

// === GET ONE USER ===
app.get("/api/users/:id", async (req, res) => {
  const db = await connectToDB();
  const id = req.params.id;
  try {
    const [user] = await db.query(
      `SELECT u.*, s.*, st.*
       FROM users u
       LEFT JOIN students s ON u.id = s.user_id
       LEFT JOIN staff st ON u.id = st.user_id
       WHERE u.id = ?`,
      [id]
    );
    if (user.length === 0)
      return res.status(404).json({ error: "User not found" });
    res.json(user[0]);
  } catch (err) {
    console.error("Fetch user error:", err.message);
    res.status(500).json({ error: "Failed to fetch user" });
  }
});

// === UPDATE STUDENT ===
app.put("/api/users/student/:id", upload.single("photo"), async (req, res) => {
  const db = await connectToDB();
  const id = req.params.id;
  const {
    first_name,
    middle_name,
    last_name,
    gender,
    dob,
    year_level,
    civil_status,
    contact_num,
    province,
    city,
    brgy,
  } = req.body;

  if (
    !first_name ||
    !last_name ||
    !gender ||
    !dob ||
    !province ||
    !city ||
    !brgy
  ) {
    return res.status(400).json({ error: "Required fields missing" });
  }

  const photo_path = req.file ? `/faces/${req.file.filename}` : null;
  const name = `${first_name} ${middle_name || ""} ${last_name}`.trim();

  try {
    await db.beginTransaction();

    const updateUser = photo_path
      ? "UPDATE users SET name = ?, photo_path = ? WHERE id = ?"
      : "UPDATE users SET name = ? WHERE id = ?";
    await db.query(
      updateUser,
      photo_path ? [name, photo_path, id] : [name, id]
    );

    await db.query(
      `UPDATE students SET
       first_name = ?, middle_name = ?, last_name = ?, gender = ?, dob = ?,
       year_level = ?, civil_status = ?, contact_num = ?, province = ?, city = ?, brgy = ?
       WHERE user_id = ?`,
      [
        first_name,
        middle_name || null,
        last_name,
        gender,
        dob,
        year_level || null,
        civil_status,
        contact_num,
        province,
        city,
        brgy,
        id,
      ]
    );

    await db.commit();
    res.json({ message: "Student updated", photo_path });
  } catch (err) {
    await db.rollback();
    console.error("Update student error:", err.message);
    res.status(500).json({ error: "Failed to update student" });
  }
});

// === UPDATE STAFF ===
app.put("/api/users/staff/:id", upload.single("photo"), async (req, res) => {
  const db = await connectToDB();
  const id = req.params.id;
  const { name, email, position, department } = req.body;

  if (!name || !position || !department) {
    return res
      .status(400)
      .json({ error: "Name, position, and department required" });
  }

  const photo_path = req.file ? `/faces/${req.file.filename}` : null;

  try {
    await db.beginTransaction();

    const updateUser = photo_path
      ? "UPDATE users SET name = ?, email = ?, photo_path = ? WHERE id = ?"
      : "UPDATE users SET name = ?, email = ? WHERE id = ?";
    await db.query(
      updateUser,
      photo_path
        ? [name, email || null, photo_path, id]
        : [name, email || null, id]
    );

    await db.query(
      "UPDATE staff SET position = ?, department = ? WHERE user_id = ?",
      [position, department, id]
    );

    await db.commit();
    res.json({ message: "Staff updated", photo_path });
  } catch (err) {
    await db.rollback();
    console.error("Update staff error:", err.message);
    res.status(500).json({ error: "Failed to update staff" });
  }
});

// === DELETE USER (SAFE + IMAGE CLEANUP) ===
app.delete("/api/users/:id", async (req, res) => {
  const db = await connectToDB();
  const id = req.params.id;

  try {
    await db.beginTransaction();

    const [user] = await db.query("SELECT photo_path FROM users WHERE id = ?", [
      id,
    ]);
    if (user.length === 0) {
      await db.rollback();
      return res.status(404).json({ error: "User not found" });
    }

    const photoPath = user[0].photo_path;

    await db.query("DELETE FROM students WHERE user_id = ?", [id]);
    await db.query("DELETE FROM staff WHERE user_id = ?", [id]);
    await db.query("DELETE FROM users WHERE id = ?", [id]);

    await db.commit();

    if (photoPath) {
      const fullPath = path.join(process.cwd(), photoPath);
      try {
        await fs.unlink(fullPath);
        console.log(`Deleted image: ${fullPath}`);
      } catch (fileErr) {
        console.warn("Image not found (already deleted):", fullPath);
      }
    }

    res.json({ message: "User and image deleted successfully" });
  } catch (err) {
    await db.rollback();
    console.error("Delete user error:", err.message);
    res.status(500).json({ error: "Failed to delete user" });
  }
});

// ========================================
// === VISITORS & ATTENDANCE ===
// ========================================
// [Same as before — no changes needed]

app.post("/api/visitors/register", async (req, res) => {
  const db = await connectToDB();
  let { name, gender, dob, purpose, contact_num, province, city, barangay } =
    req.body;

  name = name?.trim();
  province = province?.trim();
  city = city?.trim();
  barangay = barangay?.trim();

  if (contact_num) {
    contact_num = contact_num.replace(/\D/g, "");
    if (contact_num.startsWith("63")) contact_num = contact_num.slice(2);
    if (contact_num.startsWith("0")) contact_num = contact_num.slice(1);
    contact_num = contact_num.slice(0, 10);
  }

  const required = {
    name,
    gender,
    dob,
    purpose,
    contact_num,
    province,
    city,
    barangay,
  };
  const missing = Object.entries(required)
    .filter(([_, val]) => !val)
    .map(([key]) => key);

  if (missing.length > 0) {
    return res
      .status(400)
      .json({ error: "Missing fields", missing: missing.join(", ") });
  }

  if (contact_num.length !== 10) {
    return res.status(400).json({ error: "Contact number must be 10 digits" });
  }

  const now = new Date();
  const visit_date = now.toISOString().split("T")[0];
  const time_in = now.toISOString();
  const created_at = now.toISOString();

  try {
    const [result] = await db.query(
      `INSERT INTO visitors 
       (name, gender, dob, purpose, contact_num, province, city, barangay, 
        visit_date, time_in, time_out, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
      [
        name,
        gender,
        dob,
        purpose,
        contact_num,
        province,
        city,
        barangay,
        visit_date,
        time_in,
        created_at,
      ]
    );

    res.status(201).json({ visitorId: result.insertId });
  } catch (err) {
    console.error("DB Error:", err.message);
    res.status(500).json({ error: "Database error", details: err.message });
  }
});

app.get("/api/visitors", async (req, res) => {
  const db = await connectToDB();
  try {
    const [visitors] = await db.query(
      `SELECT * FROM visitors ORDER BY time_in DESC`
    );
    res.json(visitors);
  } catch (err) {
    console.error("Fetch visitors error:", err.message);
    res.status(500).json({ error: "Failed to fetch visitors" });
  }
});

app.put("/api/visitors/logout/:id", async (req, res) => {
  const db = await connectToDB();
  const { id } = req.params;
  const time_out = new Date().toISOString();

  try {
    const [result] = await db.query(
      "UPDATE visitors SET time_out = ? WHERE id = ? AND time_out IS NULL",
      [time_out, id]
    );

    if (result.affectedRows === 0) {
      return res
        .status(404)
        .json({ error: "Visitor not found or already timed out" });
    }

    res.json({ message: "Time out logged successfully" });
  } catch (err) {
    console.error("Visitor logout error:", err.message);
    res.status(500).json({ error: "Failed to log time out" });
  }
});

app.post("/api/attendance/login", async (req, res) => {
  const db = await connectToDB();
  const { useID, full_name } = req.body;
  const time_in = new Date().toISOString();
  const date_logged = time_in.split("T")[0];

  try {
    const [existing] = await db.query(
      `SELECT * FROM attendance_logs WHERE useID = ? AND date_logged = ? AND status = 'IN'`,
      [useID, date_logged]
    );

    if (existing.length > 0) {
      return res
        .status(200)
        .json({ message: "Already logged in today", existing: true });
    }

    const [result] = await db.query(
      `INSERT INTO attendance_logs (useID, full_name, time_in, date_logged, status)
       VALUES (?, ?, ?, ?, 'IN')`,
      [useID, full_name, time_in, date_logged]
    );

    res.json({ id: result.insertId, message: "Time In logged" });
  } catch (err) {
    console.error("Time In error:", err.message);
    res.status(500).json({ error: "Failed to log Time In" });
  }
});

app.put("/api/attendance/logout/:id", async (req, res) => {
  const db = await connectToDB();
  const { id } = req.params;
  const time_out = new Date().toISOString();
  const date_logged = time_out.split("T")[0];

  try {
    const [rows] = await db.query(
      `SELECT id FROM attendance_logs 
       WHERE useID = ? AND date_logged = ? AND status = 'IN'
       ORDER BY time_in DESC LIMIT 1`,
      [id, date_logged]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "No active Time-In found" });
    }

    await db.query(
      `UPDATE attendance_logs SET time_out = ?, status = 'OUT' WHERE id = ?`,
      [time_out, rows[0].id]
    );

    res.json({ message: "Time Out logged" });
  } catch (err) {
    console.error("Time Out error:", err.message);
    res.status(500).json({ error: "Failed to log Time Out" });
  }
});

app.get("/api/attendance/status/:useID", async (req, res) => {
  const db = await connectToDB();
  const { useID } = req.params;
  const today = new Date().toISOString().split("T")[0];

  try {
    const [rows] = await db.query(
      `SELECT id FROM attendance_logs 
       WHERE useID = ? AND DATE(time_in) = ? AND status = 'IN'`,
      [useID, today]
    );
    res.json({ isTimedIn: rows.length > 0 });
  } catch (err) {
    res.status(500).json({ isTimedIn: false });
  }
});

app.get("/api/attendance/logs", async (req, res) => {
  const db = await connectToDB();
  try {
    const [logs] = await db.query(`
      SELECT al.*, u.name AS full_name, u.role
      FROM attendance_logs al
      JOIN users u ON al.useID = u.id
      ORDER BY al.time_in DESC
    `);
    res.json(logs);
  } catch (err) {
    console.error("Fetch logs error:", err.message);
    res.status(500).json({ error: "Failed to fetch logs" });
  }
});

// === TEST ROUTE ===
app.get("/faceCamera", (req, res) => {
  res.send("Face camera server is running!");
});

// Start Server
const PORT = process.env.PORT || 8081;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log("IMAGES FROM /faces ARE NOW VISIBLE!");
  console.log("CSP + CORS FIXED!");
});
