const express = require("express");

const http = require("http");

const cors = require("cors");

const { Server } = require("socket.io");

const app = express();

app.use(cors());

app.use(express.json());

const server = http.createServer(app);

const io = new Server(server, {

    cors: {

        origin: "*",

        methods: ["GET", "POST"]

    }

});

const rooms = new Map();

app.get("/", (req, res) => {

    res.json({

        game: "NEON FRACTURE",

        status: "online"

    });

});

io.on("connection", (socket) => {

    console.log("Player connected:", socket.id);

    socket.on("create-room", () => {

        const code = Math.random().toString(36)

            .substring(2, 8).toUpperCase();

        rooms.set(code, {

            players: [socket.id]

        });

        socket.join(code);

        socket.emit("room-created", code);

    });

    socket.on("join-room", (code) => {

        code = String(code || "").toUpperCase();

        const room = rooms.get(code);

        if (!room || room.players.length >= 2) {

            socket.emit("room-error", "Room unavailable");

            return;

        }

        room.players.push(socket.id);

        socket.join(code);

        io.to(code).emit("player-joined", {

            players: room.players.length

        });

    });

    socket.on("select-team", (data) => {

        socket.to(data.code).emit("team-selected", {

            team: data.team

        });

    });

    socket.on("disconnect", () => {

        console.log("Player disconnected:", socket.id);

        for (const [code, room] of rooms) {

            room.players = room.players.filter(

                id => id !== socket.id

            );

            if (room.players.length === 0) {

                rooms.delete(code);

            }

        }

    });

});

const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {

    console.log("NEON FRACTURE server running on port", PORT);

});
