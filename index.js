const express = require("express")
const app = express()
const port = 3000
const cors = require('cors')
const routeUsers = require('./routes/user.js')

app.use(express.json())
app.use(
  cors({
    origin: "http://localhost:5173",
    credentials: true, // include if using cookies / Authorization headers with credentials
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use("/api",routeUsers)

app.listen(port,() => {
    console.log(`server is runing on port ${port}`)
})