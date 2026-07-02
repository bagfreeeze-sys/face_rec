// createAdmin.js
import bcrypt from "bcryptjs";
import connectToDB from "./database/db.js";

const createFirstAdmin = async () => {
  const email = "jolnhsn@school.com";
  const password = "admin123"; // Gusto mo ba baguhin? Palitan mo lang dito!

  try {
    const db = await connectToDB();

    // Check if admin already exists
    const [existing] = await db.query("SELECT * FROM admins WHERE email = ?", [
      email,
    ]);
    if (existing.length > 0) {
      console.log("Admin already exists!");
      process.exit(0);
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    // Insert admin
    await db.query("INSERT INTO admins (email, password_hash) VALUES (?, ?)", [
      email,
      password_hash,
    ]);

    console.log("FIRST ADMIN CREATED SUCCESSFULLY!");
    console.log(`Email: ${email}`);
    console.log(`Password: ${password}`);
    console.log("");
    console.log("Login at: http://localhost:3000/admin/login");
    process.exit(0);
  } catch (err) {
    console.error("Error creating admin:", err.message);
    process.exit(1);
  }
};

createFirstAdmin();
