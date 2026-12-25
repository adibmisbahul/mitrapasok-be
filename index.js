const express = require("express")
const app = express()
const port = 3000
const routeUsers = require('./routes/user.js')

app.use(express.json())
app.use("/api",routeUsers)

app.listen(port,() => {
    console.log(`server is runing on port ${port}`)
})