// server.js
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Define the authoritative game state on the server
const serverGameState = {
    // A mapping of player IDs to their game data
    players: {},
    // The central, authoritative list of farm plots
    plots: [],
    // Game constants
    gameConstants: {
        crops: [
            { name: 'Moonflower', icon: '🌙', growTime: 5000 }, // 5 seconds for testing
            { name: 'Firefruit', icon: '🔥', growTime: 7000 },
            { name: 'Crystal Tree', icon: '💎', growTime: 10000 }
        ],
        plotCost: 50, // Cost in gold to buy a new plot
        maxPlots: 24, // Maximum number of plots allowed
    }
};

// Initialize plots with all 24 plots from the start
for (let i = 0; i < serverGameState.gameConstants.maxPlots; i++) {
    serverGameState.plots.push({
        planted: false,
        crop: null,
        plantTime: 0,
        ready: false
    });
}

// Serve static files from the 'public' directory
app.use(express.static('public'));

io.on('connection', (socket) => {
    console.log(`Player connected: ${socket.id}`);

    // Create a new player entry and send initial state
    serverGameState.players[socket.id] = {
        name: `Player_${Math.floor(Math.random() * 1000)}`,
        gold: 150,
        level: 1,
    };

    // Send the full game state to the new client
    io.to(socket.id).emit('game_state', {
        myPlayer: serverGameState.players[socket.id],
        plots: serverGameState.plots,
        players: Object.values(serverGameState.players),
        gameConstants: serverGameState.gameConstants
    });

    // Broadcast a new player joined message
    io.emit('notification', `A new player has joined: ${serverGameState.players[socket.id].name}`);

    // --- Core Game Logic Handlers ---

    // Handle a 'plant' request from a player
    socket.on('plant', (plotIndex) => {
        const plot = serverGameState.plots[plotIndex];
        const player = serverGameState.players[socket.id];

        // Server-side validation
        if (plot && !plot.planted && player) {
            // Select a random crop to plant
            const crops = serverGameState.gameConstants.crops;
            const cropType = crops[Math.floor(Math.random() * crops.length)];

            // Update the authoritative game state
            plot.planted = true;
            plot.crop = cropType;
            plot.plantTime = Date.now();
            plot.ready = false;

            // Set a timer for the crop to mature
            setTimeout(() => {
                if (plot.planted) {
                    plot.ready = true;
                    io.emit('game_state_update', { plots: serverGameState.plots });
                }
            }, cropType.growTime);

            console.log(`${player.name} planted a ${cropType.name} at plot ${plotIndex}`);
            io.emit('game_state_update', { plots: serverGameState.plots });
        }
    });

    // Handle a 'harvest' request from a player
    socket.on('harvest', (plotIndex) => {
        const plot = serverGameState.plots[plotIndex];
        const player = serverGameState.players[socket.id];

        // Server-side validation
        if (plot && plot.ready && plot.planted && player) {
            player.gold += 10;
            
            // Reset the plot state
            plot.planted = false;
            plot.crop = null;
            plot.ready = false;
            plot.plantTime = 0;

            console.log(`${player.name} harvested a crop at plot ${plotIndex}`);
            io.emit('game_state_update', { 
                plots: serverGameState.plots,
                players: Object.values(serverGameState.players),
            });
        }
    });

    // Handle a 'buy_plot' request from a player
    socket.on('buy_plot', () => {
        const player = serverGameState.players[socket.id];
        const cost = serverGameState.gameConstants.plotCost;

        if (player.gold >= cost && serverGameState.plots.length < serverGameState.gameConstants.maxPlots) {
            player.gold -= cost;
            serverGameState.plots.push({
                planted: false,
                crop: null,
                plantTime: 0,
                ready: false
            });
            console.log(`${player.name} bought a new plot!`);
            io.emit('game_state_update', { 
                plots: serverGameState.plots,
                players: Object.values(serverGameState.players),
            });
        } else {
            io.to(socket.id).emit('notification', 'Not enough gold to buy a new plot!');
        }
    });
    
    // Handle player disconnections
    socket.on('disconnect', () => {
        console.log(`Player disconnected: ${socket.id}`);
        delete serverGameState.players[socket.id];
        io.emit('game_state_update', { players: Object.values(serverGameState.players) });
    });
});

// Start the server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
