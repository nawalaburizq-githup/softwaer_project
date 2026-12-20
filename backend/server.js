const express = require("express");
const cors = require("cors");
const transporter = require("./config/email");

transporter.verify((error, success) => {
  if (error) {
    console.log("Email connection failed:", error.message);
  } else {
    console.log("Gmail connected successfully!");
  }
});

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.send("Backend is running!");
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
