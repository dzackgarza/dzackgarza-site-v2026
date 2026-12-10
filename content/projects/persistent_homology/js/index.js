const $ = window.$;

function getStats() {
	let stats = new window.Stats();
	stats.setMode(0);
	stats.domElement.style.position = "absolute";
	stats.domElement.style.left = "0px";
	stats.domElement.style.top = "0px";
	document.body.appendChild(stats.domElement);
	return stats;
}

var Constellation = (function() {
	let canvas, context, config, paused = false,
		thresholdsVisible = true;
	let defaults = {
		star: {
			color: "rgba(255, 255, 255, .6)",
			radius: 1,
			randomRadius: false
		},
		line: {
			color: "rgba(255, 255, 255, .5)",
			width: 0.2
		},
		position: {
			x: 0,
			y: 0
		},
		width: $("#canvasContainer").width(),
		height: $("#canvasContainer").height(),
		velocity: 0.1,
		numStars: 100,
		radius: 150,
		stars: []
	};

	let thresholdColor = "rgba(255,255,255,0.05)";

	let Star = function(id) {
		this.id = id;
		this.neighbors = {};
		this.degree = 0;
		this.x = Math.random() * canvas.width;
		this.y = Math.random() * canvas.height;

		this.vx = config.velocity - Math.random() * 0.5;
		this.vy = config.velocity - Math.random() * 0.5;

		this.radius = config.star.randomRadius ?
			Math.random() * config.star.radius :
			config.star.radius;
	};

	Star.prototype = function() {

		let _drawCircle = function() {
			context.beginPath();
			context.fillStyle = thresholdColor;
			context.arc(this.x, this.y, config.linkThreshold, 0, Math.PI * 2, false);
			context.fill();
			context.closePath();
		};

		let _drawSelf = function() {
			context.beginPath();
			context.fillStyle = config.star.color;
			context.arc(this.x, this.y, this.radius, 0, Math.PI * 2, false);
			context.fill();
			context.closePath();
			context.fillStyle = "white";
			context.fillText(`${this.id}`, this.x - this.radius, this.y - this.radius);
		};

		let _connectTo = function(otherStar) {
			if (!this.isConnectedTo(otherStar)) {
				this.degree += 1;
				this.neighbors[otherStar.id] = otherStar;
			}
			context.beginPath();
			context.moveTo(this.x, this.y);
			context.lineTo(otherStar.x, otherStar.y);
			context.stroke();
			context.closePath();
		};

		let _disconnectFrom = function(otherStar) {
			if (this.isConnectedTo(otherStar)) {
				this.neighbors[otherStar.id] = null;
				this.degree -= 1;
			}
		};

		let _isConnectedTo = function(otherStar) {
			return this.neighbors[otherStar.id] != null;
		};

		let _getNeighbors = function() {
			return Object.values(this.neighbors).filter(neighbor => neighbor !== null);
		};

		let _checkCollision = function() {
			this.vy = this.y < 0 || this.y > canvas.height ? -this.vy : this.vy;
			this.vx = this.x < 0 || this.x > canvas.width ? -this.vx : this.vx;
		};

    let _continueMoving = function() {
			this.x += this.vx;
			this.y += this.vy;
    }

		let _update = function() {
			this.checkCollision();
      if(!paused) this.continueMoving();
			if (thresholdsVisible) this.drawCircle();
			this.drawSelf();
		};

		return {
			update: _update,
			checkCollision: _checkCollision,
      continueMoving: _continueMoving,
			drawSelf: _drawSelf,
			drawCircle: _drawCircle,
			connectTo: _connectTo,
			disconnectFrom: _disconnectFrom,
			isConnectedTo: _isConnectedTo,
			getNeighbors: _getNeighbors
		};

	}();

	let _loop = function(callback) {
		callback();

		window.requestAnimationFrame(
			function() {
				config.statDisplay.begin();
				Constellation.loop(callback);
				config.statDisplay.end();
			}
		);
	};

	let _updateStars = function() {

		context.clearRect(0, 0, canvas.width, canvas.height);

		config.stars.map(s => s.update());











		for (var i = 0; i < config.numStars; i++) {
			var iStar = config.stars[i];
			for (var j = i + 1; j < config.numStars; j++) {
				var jStar = config.stars[j];
				if (
					Math.abs(iStar.x - jStar.x) < config.linkThreshold &&
					Math.abs(iStar.y - jStar.y) < config.linkThreshold
				) {
					iStar.connectTo(jStar);
				} else {
					iStar.disconnectFrom(jStar);
				}
			}
		}

	};

	return {
		start: function(options) {
			config = $.extend(true, {}, defaults, options);

			canvas = document.getElementById(config.canvas);
			context = canvas.getContext('2d');

			canvas.width = config.width;
			canvas.height = config.height;
			context.fillStyle = config.star.color;
			context.strokeStyle = config.line.color;
			context.lineWidth = config.line.width;
			context.font = "14px Arial";

			config.position = {
				x: canvas.width * 0.5,
				y: canvas.height * 0.5
			};

			for (let i = 0; i < config.numStars; i++) {
				config.stars.push(new Star(i));
			}

			_loop(_updateStars);
		},

		loop: _loop,

		setLinkTreshold(value) {
			config.linkThreshold = value;
		},

		togglePause() {
			paused = !paused;
		},

		toggleThresholds() {
			thresholdsVisible = !thresholdsVisible;
		},

		resetVertices() {
			config.stars = [];
			for (let i = 0; i < config.numStars; i++) {
				config.stars.push(new Star(i));
			}
		}
	};
})();

let nodeRadius = 5,
	initialThreshold = nodeRadius * 30;

var config = {
	canvas: 'canvasContents',
	star: {
		radius: nodeRadius,
		color: "rgba(0,51,128, 0.8)"
	},
	line: {
		width: 0.5 * nodeRadius,
		color: "rgba(46,178,255, 0.3)"
	},
	numStars: 20,
	paused: false,
	linkThreshold: initialThreshold,
	statDisplay: getStats()
};

Constellation.start(config);

$("#toggleThreshold").click(Constellation.toggleThresholds);
$("#getNewVertices").click(Constellation.resetVertices);
$("#togglePause").click(Constellation.togglePause);

$("#thresholdTweak").prop({
	min: nodeRadius,
	max: Math.max(
		$("#canvasContainer").height(),
		$("#canvasContainer").width()
	),
	value: initialThreshold
});

function showVal(newVal) {
	document.getElementById("thresholdOutput").textContent = newVal;
	Constellation.setLinkTreshold(newVal);
}
