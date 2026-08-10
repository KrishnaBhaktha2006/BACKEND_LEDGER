require("node:dns/promises").setServers(["1.1.1.1", "8.8.8.8"]);
require("dotenv").config()

const app = require("./src/app")
const connectToDB = require("./src/config/db")

connectToDB()

app.listen(6942, () => {
    console.log("Server is running on port 6942")
})
