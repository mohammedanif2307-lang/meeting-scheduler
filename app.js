const express = require('express');
const { request } = require('http');
const path = require('path')
const app = express()

app.use(express.json())

const {open} = require('sqlite')
const sqlite = require('sqlite3')
const jwt = require('jsonwebtoken')
const bcrypt = require('bcrypt')

const dbPath = path.join(__dirname, 'meeting.db')

let db = null

const initilizeDbAndServer = async () => {
    try{
        db = await open({
            filename: dbPath,
            driver: sqlite.Database
        })
        app.listen(3000, () => {
            console.log('Server is Running')
        })
    }
    catch(e) {
        console.log(`DB Error ${e.message}`)
        process.exit(1)
    }
}

initilizeDbAndServer()


const authentication = async (request, response, next) => {
    let token;
    const authHeader = request.headers['authorization']

    if (authHeader !== undefined){
        token = authHeader.split(" ")[1]
    }
    if (token === undefined) {
        response.status(401).send('Authorization Error')
    }
    else{
        jwt.verify(token, "MESSAGE", (error, payload) => {
            if(error) {
                response.status(401).send('Invalid Access Token')
            }
            else{
                request.email = payload.email
                next()
            }
        })
    }

} 

//Creating Users
app.post('/users/', async (request, response) => {
    const {name, password, email} = request.body
    const verifyUser = `SELECT * FROM users WHERE email = '${email}';`

    const result = await db.get(verifyUser)
    
    if (result === undefined) {
        const hashedPass = await bcrypt.hash(password, 10)
        const insertQuery = `INSERT INTO users(name, password,email)
        VALUES('${name}','${hashedPass}','${email}');`
        const userId = await db.run(insertQuery)
        response.send(`User created with ID ${userId.lastID}`)
    }
    else {
        response.status(400).send('Email already exists')
    }
})

//User login 
app.post('/login/', async (request, response) => {
    const {email, password} = request.body
    const userExistsQuery = `SELECT * from users WHERE email = '${email}';`

    const userExists = await db.get(userExistsQuery)

    if (userExists !== undefined) {
        const verifyPass = await bcrypt.compare(password, userExists.password)
        if (verifyPass === true) {
            const payload = {email : email}
            const jwtToken = jwt.sign(payload, "MESSAGE")

            response.send({jwtToken})
        }
        else{
            response.status(400).send("Invalid Password")
        }
    }else {
        response.status(400).send("User doesn't exists")
    }
})


app.get('/users/:id/', authentication, async (request,response) => {
    const {id} = request.params
    const query = `SELECT * from users WHERE id = ${id};`
    const result = await db.get(query)
    if (result === undefined) {
        response.status(404).send('Invalid User')
    }
    else{
        response.send(result)
    }
})

app.get('/meetings/:userId/', async (request, response) => {
    const {userId} = request.params 
    const query = `SELECT  users.id, meetingss.title,
    meetingss.start_time, meetingss.end_time
    FROM users INNER JOIN meetingss ON 
    users.id = meetingss.user_id WHERE meetingss.user_id = ${userId};`
    const result = await db.all(query)
    response.send(result)
})

app.post('/meetings/', async (request, response) => {
    const {userId, title, startTime, endTime} = request.body 
    const formatedStartTime = new Date(startTime).toISOString().slice(0,19).replace("T"," ")
    const formatedEndTime = new Date(endTime).toISOString().slice(0,19).replace("T"," ")
    
     if (formatedStartTime > formatedEndTime) {
        response.status(400).send('Time Range Error')
     }


    const verifyQuery = `SELECT * FROM meetingss WHERE user_id = ${userId} AND 
    start_time < '${formatedEndTime}' AND end_time > '${formatedStartTime}';`

    const existingMeetings = await db.all(verifyQuery)

    if (existingMeetings.length > 0) {
        response.send('Time Slot Booked')
    }

    const query = `INSERT INTO meetingss (user_id, title, start_time, end_time)
    VALUES(${userId},'${title}','${formatedStartTime}','${formatedEndTime}');`

    await db.run(query)
    response.send('Meeting Scheduled')    
})

