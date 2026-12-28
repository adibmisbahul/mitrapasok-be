const express = require("express")
const router = express.Router()
const userController = require("../controllers/user.js")
const dashboardController = require("../controllers/dashboard.js")


router.post("/login",userController.login)
router.post("/register",userController.register)
router.post("/dashboard",dashboardController.getDashboard)


module.exports = router
