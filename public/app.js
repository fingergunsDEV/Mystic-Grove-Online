// app.js

let gameState = {};
const socket = io();

// Listen for the initial and all subsequent game state updates from the server
socket.on('game_state', (data) => {
    // The server's data is the single source of truth.
    // Overwrite the local game state with the server's data.
    gameState = data;
    updateUI();
});

// Create farm grid based on the game state received from the server
function createFarmGrid() {
    const grid = document.getElementById('farmGrid');
    grid.innerHTML = '';
    
    // The loop now depends on the plots array from the server
    gameState.plots.forEach((plot, index) => {
        const plotElement = document.createElement('div');
        plotElement.className = 'plot';
        
        if (plot.planted) {
            plotElement.classList.add('planted');
            plotElement.innerHTML = `<span class="crop">${plot.crop.icon}</span>`;
            if (plot.ready) {
                plotElement.classList.add('ready');
            }
        }

        // Send a request to the server when a plot is clicked
        plotElement.onclick = () => {
            if (plot.planted) {
                socket.emit('harvest', index);
            } else {
                socket.emit('plant', index);
            }
        };

        grid.appendChild(plotElement);
    });
}

// Update the entire UI based on the new game state
function updateUI() {
    const myPlayer = gameState.players[socket.id];
    
    if (myPlayer) {
        document.getElementById('gold').textContent = myPlayer.gold;
        document.getElementById('playerLevel').textContent = myPlayer.level;
    }
    
    // Dynamically update the farm plots
    createFarmGrid();

    // Update the list of online players
    updatePlayerList();

    // Update the buy plot button
    updatePlotButtons();
}

// Update the list of online players based on the server's data
function updatePlayerList() {
    const playerList = document.getElementById('playerList');
    playerList.innerHTML = '';
    const playersArray = Object.values(gameState.players);

    playersArray.forEach(player => {
        const playerItem = document.createElement('div');
        playerItem.className = 'player-item';
        
        playerItem.innerHTML = `
            <div>
                <div style="font-weight: 600;">${player.name}</div>
                <div style="font-size: 0.8rem; opacity: 0.8;">Lv.${player.level} • ${player.gold} 🪙</div>
            </div>
            <div class="player-status">
                <div class="status-dot" style="background: #00ff88;"></div>
                <span style="font-size: 0.8rem;">Online</span>
            </div>
        `;
        playerList.appendChild(playerItem);
    });
    
    document.getElementById('playerCount').textContent = playersArray.length;
}

// Client-side functions now just send messages to the server
function plantAll() {
    // This is more complex in a real multiplayer game, but for now,
    // we'll just send a message for each empty plot.
    gameState.plots.forEach((plot, index) => {
        if (!plot.planted) {
            socket.emit('plant', index);
        }
    });
}

function harvestAll() {
    gameState.plots.forEach((plot, index) => {
        if (plot.ready) {
            socket.emit('harvest', index);
        }
    });
}

// Function to update the visibility of the "Buy New Plot" button
function updatePlotButtons() {
    const buyPlotButton = document.getElementById('buyPlot');
    if (buyPlotButton) {
        // Show the button if not all plots are unlocked
        if (gameState.plots.length < 24) {
            buyPlotButton.style.display = 'block';
        } else {
            buyPlotButton.style.display = 'none';
        }
    }
}

// Buy a new plot
function buyPlot() {
    socket.emit('buy_plot');
}


// Placeholder functions for now, as their logic is now server-side
function showNotification(message) {
    const notification = document.getElementById('notification');
    notification.textContent = message;
    notification.classList.add('show');
    
    setTimeout(() => {
        notification.classList.remove('show');
    }, 3000);
}

function sendMessage() {
    // Send chat message to server
    const chatInput = document.getElementById('chatInput');
    const message = chatInput.value;
    if (message.trim()) {
        socket.emit('chat_message', message);
        chatInput.value = '';
    }
}
