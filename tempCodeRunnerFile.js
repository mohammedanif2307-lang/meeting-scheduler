const express = require('express');
const path = require('path')
const app = express()

const {open} = require('sqlite')
const sqlite = require('sqlite3')

const dbPath = path.join(__dirname, 'meetings.db')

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

app.get('/', async (request,response) => {
    const query = `SELECT * from meetings;`
    const result = await db.all(query)
    response.send(result)
})



