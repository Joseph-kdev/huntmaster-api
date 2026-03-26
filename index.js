import app from "./api/extractSkills.js";

const port = process.env.PORT || 3000;

app.listen(port, () => {
    console.log("Server running on 3000");
})