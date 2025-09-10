import { distance, canSee, lineIntersectsLine, lineIntersectsRect, pointInRect, aStar, getNodeAtEntity} from './util.js';

let player;
let playerWidth = 20;
let playerHeight = 20;
let map = [];
let enemies = [];
let camToX = 0;
let camToY = 0;
let camFade = 1;
let camFadeY = 1;
let currentKey = null;
let jumpSFX;
let nodes;
let mapDisplacementX = 0;
let mapDisplacementY = 0;
let nodesConnected = false;
let graph = {};

window.preload = async function(){
    //GET MAP DATA
    let mapData = await fetch("./Sources/map.json");
    map = await mapData.json();
    let enemyData = await fetch("./Sources/enemies.json");
    enemies = await enemyData.json();
    nodes = mapNodes();
    jumpSFX = document.getElementById("jumpsound");
    strokeWeight(0);

};

window.setup = function() {
    imageMode(CENTER);
    createCanvas(windowWidth-20, windowHeight-20);
    //INIT PLAYER
    player = {
        x: (width/2) - (playerWidth/2),
        y: (height/2) - (playerHeight/2),
        screenX: -playerWidth/2,
        screenY: -playerHeight/2,
        universalX: null,
        universalY: null,
        worldX: 0,
        worldY: 0,
        xSpeedFactor: 1,
        ySpeedFactor: 1,
        camx: 0,
        camy: 0,
        xv: 0,
        yv: 0,
        prevX: 0,
        prevY: 0,
        lastNode: 0,
        height: playerHeight,
        width: playerWidth,
        crouch: false,
        grounded: null
    };
};

//RECURSIVE CALL
window.draw = function() {
    background("black");
    let testNode1 = {position: {universalX: 590, universalY: 290}};
    let testNode2 = {position: {universalX: 700, universalY: 195}};
    findKey(); 
    drawMap();
    checkCollisions(player);
    doEnemies();
    camTo(camFade, camToX, camFadeY, camToY);
    movePlayer();
    drawPlayer();
    if(nodes) {

        if(!nodesConnected){
            connectNodes();
            nodesConnected = true;
        };
    };
    strokeWeight(1)
    
};

//DRAW PLAYER
function drawPlayer() {
    player.universalX = player.x - (width/2);
    player.universalY = player.y - (height/2);
    fill('white');
    rect(player.screenX+width/2, player.screenY+height/2, player.width, player.height);

    let prev = {
        universalX: player.prevX,
        universalY: player.prevY,
        width: 0,
        height:0
    };

    let playerPos = {
        universalX: player.worldX,
        universalY: player.worldY,
        width: 0,
        height:0
    };

    if(!distance(prev, playerPos, 20) && nodes){
        player.prevX = player.worldX;
        player.prevY = player.worldY;
        player.lastNode = getNodeAtEntity(playerPos, nodes, mapDisplacementX, mapDisplacementY);
    }
};

//MOVE PLAYER
function movePlayer() {
    player.worldX += (player.xSpeedFactor)*(player.xv);
    player.worldY += player.yv;
    player.x += (player.xSpeedFactor)*(player.xv);
    player.y += player.yv;
    player.screenX += (player.xSpeedFactor)*(player.xv);
    player.screenY += player.yv;
};

//FIND KEYS
function findKey() {
        //BOTH
    if((keyIsDown(65) || keyIsDown(LEFT_ARROW)) && (keyIsDown(68) || keyIsDown(RIGHT_ARROW))){
        player.xv = 0;
    } else if((keyIsDown(68) || keyIsDown(RIGHT_ARROW)) && (!keyIsDown(16) || !player.grounded)){
        //D (RIGHT)
        player.xv = 5;
    } else if((keyIsDown(65) || keyIsDown(LEFT_ARROW)) && (!keyIsDown(16) || !player.grounded)) {
        //A (LEFT)
        player.xv = -5;
    } else {
        //NONE
        player.xv = 0;
    };

    //S (CROUCH)
    
    if((keyIsDown(83) || keyIsDown(DOWN_ARROW)) && !(keyIsDown(16) || !player.grounded) && player.yv ==0){
        player.height = 10;
        player.xSpeedFactor = 0.5;
        player.ySpeedFactor = 0.5;
        if(!player.crouch){
            player.crouch = true;
            player.screenY += player.height;
            player.y += player.height;
        };
    } else if(!(keyIsDown(83) || keyIsDown(DOWN_ARROW) && player.grounded)){
        if(player.crouch){
            player.screenY -= player.height;
            player.y -= player.height;
        };
        player.crouch = false;
        player.height = 20;
        player.xSpeedFactor = 1;
        player.ySpeedFactor = 1;
    };
    
    //SPACE (JUMP)
    if(keyIsDown(32) && player.grounded && (!keyIsDown(16) || !player.grounded) && !(keyIsDown(83) || keyIsDown(DOWN_ARROW))){
        player.yv = (-30)*(player.ySpeedFactor);
        jumpSFX.pause();
        jumpSFX.currentTime = 0;
        jumpSFX.play();
    };

    if (!keyIsPressed){
        player.xv = 0;
        player.height = 20;
        player.xSpeedFactor = 1;
        player.ySpeedFactor = 1;
    };

    //GRAVITY 
    if(player.yv < 30){
        player.yv += 1.5;
    };
};

function checkCollisions(object){
    object.grounded = false;
    for(let block of map){
        let hit = false;

        let objectXL = object.universalX + object.xv;
        let objectXR = objectXL + object.width;
        let objectYT = object.universalY + object.yv;
        let objectYB = objectYT + object.height;
        let objectHalfYT = object.universalY + object.yv/2;
        let objectHalfYB = objectHalfYT + object.height;

        let mapXL = block.universalX;
        let mapXR = mapXL + block.width;
        let mapYT = block.universalY;
        let mapYB = mapYT + block.height;

        if((((objectYB > mapYT) && (objectYT < mapYB)) || ((objectHalfYB > mapYT) && (objectHalfYT < mapYB))) && (((object.universalX+object.width) > mapXL) && ((object.universalX) < mapXR))){
            hit = true;
        };

        //Y COLLISIONS
        if ((object.yv > 0) && hit){
            if(((object.universalY + object.height) < mapYT) && (objectYB > mapYT) && hit){
                object.yv = Math.floor((mapYT - (object.universalY + object.height)));
            } else {
                object.yv = 0;
            };
            object.grounded = true;
        }else if((object.yv < 0) && hit){ 
            if(((object.universalY) > mapYB) && (objectYT < mapYB) && hit){
                object.yv = Math.floor(-(object.universalY - mapYB) + 1);
            } else {
                object.yv = 0;
            };
        };

        //X COLLISIONS
        if((((object.universalY + object.height) > mapYT) && (object.universalY < mapYB)) && (objectXR > mapXL) && (objectXL < mapXR)){
            if(((object.universalX + object.width) < mapXL) && (objectXR > mapXL)){
                object.xv = mapXL - (object.universalX + object.width);
            }else if((object.universalX > mapXR) && (objectXL < mapXR)){
                object.xv = -(object.universalX - mapXR);
            }else {
                object.xv = 0;
            };
        };

        objectXL = object.universalX + object.xv;
        objectXR = objectXL + object.width;
        objectYT = object.universalY + object.yv;
        objectYB = objectYT + object.height;
        objectHalfYT = object.universalY + object.yv/2;
        objectHalfYB = objectHalfYT + object.height;

        mapXL = block.universalX;
        mapXR = mapXL + block.width;
        mapYT = block.universalY;
        mapYB = mapYT + block.height;

        //CORNER CLIPS
        if((objectXL < mapXR) && (objectXR > mapXL) && (objectYT < mapYB) && (objectYB > mapYT)){
            object.xv = 0;
            object.yv = -1;
            if(object.yv == 0){
            }
        };
    };

//CAMERA BARRIER COLLISIONS
        //X
        let deviationX = Math.abs(player.screenX) - 25;
        camToX = player.worldX + player.xv * 8;
        if(((player.screenX + player.xv) > 25) || ((player.screenX + player.xv) < -25)){
            camFade = deviationX/5;
        } else {
            camFade = 0;
        };
    
        //Y
        let deviationY = Math.abs(player.screenY) - 200;
        camToY = player.worldY + player.yv * 8;
        if(((player.screenY + player.yv) > 200) || ((player.screenY + player.yv) < -200)){
            camFadeY = deviationY/5;
        } else {
            camFadeY = 0;
        };

//CAMERA MANUAL MOVEMENTS
        let manualDeviation = (target, position) => {
            return (target - position)/10;
        };

        function noCamX(){
            camFade = Math.abs(manualDeviation(player.worldX, player.camx));
            camToX = player.worldX;
        };

        function noCamY(){
            camFadeY = Math.abs(manualDeviation(player.worldY, player.camy));
            camToY = player.worldY;
        };

        if(keyIsDown(16) && player.grounded){
            if((keyIsDown(65) || keyIsDown(LEFT_ARROW)) && (keyIsDown(68) || keyIsDown(RIGHT_ARROW))){
            //BOTH
                noCamX();
            }else if(keyIsDown(68) || keyIsDown(RIGHT_ARROW)){
            //D
                camFade = manualDeviation(player.worldX + 300, player.camx);
                camToX = player.worldX + 300;
            }else if(keyIsDown(65) || keyIsDown(LEFT_ARROW)){
            //A
                camFade = -manualDeviation((player.worldX - 300), player.camx);
                camToX = player.worldX - 300;
            }else {
                noCamX();
            };
            
            if((keyIsDown(83) || keyIsDown(DOWN_ARROW)) && (keyIsDown(87) || keyIsDown(UP_ARROW))){
            //BOTH
                noCamY();
            }else if(keyIsDown(83) || keyIsDown(DOWN_ARROW)){
            //S
                camFadeY = manualDeviation((player.worldY + 300), player.camy);
                camToY = player.worldY + 300;
            }else if(keyIsDown(87) || keyIsDown(UP_ARROW)){
            //W
                camFadeY = -manualDeviation((player.worldY - 300), player.camy);
                camToY = player.worldY - 300;
            }else {
                noCamY();
            };
        }

    //DRAW UNIVERSAL
    //for(let i = 0; i < map.length; i++){
    //    //UPDATE MAP
    //    //DRAW MAP
    //    let mapIndex = map[i];
    //    fill("purple");
    //    rect(mapIndex.universalX, mapIndex.universalY, mapIndex.width, mapIndex.height);
    //    fill('red');
    //    rect(player.universalX, player.universalY, playerWidth, playerHeight);
    //    fill('yellow');
    //    rect(player.screenX, player.screenY, playerWidth, playerHeight);
    //}
    //LOGS
    //console.log(`BLOCK: ${map[3].universalX}, ${map[3].universalY} ` + `UNIVERSAL: ${player.universalX}, ${player.universalY} NATURAL: ${player.x}, ${player.y} SCREEN: ${player.screenX}, ${player.screenY}`)
};

function drawMap(){
    for(let block of map){
        //UPDATE MAP
        block.screenX = block.universalX + (width/2);
        block.screenY = block.universalY + (height/2);

        //DRAW MAP
        fill("blue");
        rect(block.screenX, block.screenY, block.width, block.height);
        //fill('white');
        //text(block.name, block.screenX + 10, block.screenY + 10);
    };
};

//DO ENEMIES
function doEnemies(){

    for(let enemy of enemies){
        //UPDATE ENEMIES

        enemy.universalX += enemy.xv;
        enemy.universalY += enemy.yv;

        enemy.screenX = enemy.universalX + (width/2);
        enemy.screenY = enemy.universalY + (height/2);

        let prev = {
            universalX: enemy.prevX,
            universalY: enemy.prevY,
            width: 0,
            height:0
        };

        let enemyPos = {
            universalX: enemy.universalX - mapDisplacementX,
            universalY: enemy.universalY - mapDisplacementY,
            width: 0,
            height:0
        }

        if(!distance(prev, enemyPos, 20) && nodes && enemy.grounded){
            enemy.prevX = enemyPos.universalX;
            enemy.prevY = enemyPos.universalY;
            enemy.lastNode = getNodeAtEntity(enemyPos, nodes, mapDisplacementX, mapDisplacementY);
        };

        //DRAW
        fill('red');
        rect(enemy.screenX, enemy.screenY, enemy.width, enemy.height);

        //GRAVITY
        if(enemy.yv < 30){
            enemy.yv += 1.5;
        }

        enemyAI(enemy);
        checkCollisions(enemy);
    }
};

//ENEMY AI
function enemyAI(enemy){
    if(enemy.type == 'normal'){
        if(canSee(enemy, map, player)){
            enemy.sawPlayer = true;
        };
        if(enemy.sawPlayer){
            if(!distance(player, enemy, enemy.chaseRange)){
                enemy.sawPlayer = false;
            };
            //console.log(enemy.name)
            if(enemy.prevNode != enemy.lastNode || player.lastNode != enemy.pathway[enemy.pathway.length-1]){
                enemy.prevNode = enemy.lastNode;
                //console.log(enemy.pathway);
                enemy.pathway = aStar(graph, enemy.lastNode, player.lastNode, enemy, nodes).path;
                //enemy.pathway.shift();
                //console.log(enemy.pathway)
                //console.log(enemy.lastNode);
            };
        } else {
            enemy.pathway = [];
        };

        if(enemy.pathway && enemy.pathway.length > 0 && !distance(enemy, player, 30)){
            //console.log(enemy.pathway);
            //console.log(enemy.lastNode);
            let nextNode = enemy.pathway[0];
            let dir = 1;
            if(nodes[nextNode-1].position.universalX < nodes[enemy.lastNode-1].position.universalX){
                dir = -1;
            } else if(nextNode == enemy.lastNode){
                enemy.pathway.shift();
                dir = 0;
            };
            let nextAction;
            let xv;
            let hitTop;
            for(let connection of graph[enemy.lastNode]){
                if(connection[0] == nextNode){
                    nextAction = connection[5];
                    xv = Math.ceil(Math.abs(connection[3]));
                    hitTop = connection[4];
                };
            };
            
            if(nextAction == 'walk'){
                enemy.xv = xv*dir;
            };
            
            if(nextAction == 'drop'){
                enemy.xv = xv*dir;
            };

            if(nextAction == 'jump'){
                if(hitTop){
                    enemy.xv = enemy.maxSpeed * dir;
                } else {
                    enemy.xv = xv*dir;
                };

                if(enemy.grounded){
                    enemy.yv = -30;
                };
            };
        } else {
            enemy.xv = 0;
        };
    };
};

//MAP NODES
function mapNodes(){
    const nodes = [];
    let nodeId = 1;
    for (let block of map){
        let { universalX, universalY} = block;
        let numNodes = Math.ceil(block.width/20);
        let nodeSpacing = block.width / numNodes;

        for(let i = 0; i <= numNodes; i++){
            nodes.push({
                id:nodeId++,
                position:{universalX: universalX + i*nodeSpacing, universalY},
                placement: (i == 0 || i == numNodes) ? 'end' : 'middle',
                connections: [],
                jumpConnections: [],
                dropConnections: []
            });
        };
    };

    return nodes;
};

//CONNECT NODES
function connectNodes(){
    connectPlatforms();
    connect(-30, 1.5, 4.5, 'normal');

    for(let node of nodes){
        let nodeGraph = [];

        for(let connection of node.connections){
            let arr = connection;
            if(!connection.includes(null)){
                arr.push('any');
                arr.push(4);
                arr.push(false);
                arr.push('walk');
                nodeGraph.push(arr);
            };
        };
        for(let connection of node.jumpConnections){
            let arr = connection;
            arr.push('jump');
            nodeGraph.push(arr);
        };  
        for(let connection of node.dropConnections){
            let arr = connection;
            arr.push('drop');
            nodeGraph.push(arr);
        };
        graph[node.id] = (nodeGraph);
    };
};

function connectPlatforms() {
    for(let node of nodes){
        for(let otherNode of nodes){
            let notHit = true;
            for(let block of map){
                if(lineIntersectsRect(node.position.universalX, node.position.universalY, otherNode.position.universalX, otherNode.position.universalY, block) || pointInRect(node.position, block)){
                    notHit = false;
                    break;
                }
            }
            if(node != otherNode && notHit){
                if(Math.abs(node.position.universalX - otherNode.position.universalX) <= 20 && Math.round(node.position.universalY - otherNode.position.universalY) == 0){
                    node.connections.push([otherNode.id, 1]);
                } else if(node.placement == 'end') {
                    node.connections.push([null, 1]);
                };
            };
        };
    };
}

//JUMP CONNECTIONS
function connect(jumpSpeed, gravity, maxSpeed, type){
    for(let node of nodes){
        for(let otherNode of nodes){
            if(node != otherNode){

                let dx = node.position.universalX - otherNode.position.universalX;
                let dy = node.position.universalY - otherNode.position.universalY;

                let maxHeight = ((-(Math.abs(jumpSpeed)**2))/(2*-Math.abs(gravity)));
                let timeToTarget = Math.abs((2*maxHeight)/(-(Math.abs(jumpSpeed)))) + Math.abs(Math.sqrt(-2*(-Math.abs(gravity))*Math.abs(maxHeight+(dy)))/-Math.abs(gravity));
                let xv = dx/timeToTarget;

                if(Math.abs(dy) <= 800 && Math.abs(dx) <= 300){
                    //console.log(node.connections)
                    for(let connection of node.connections){
                        if(connection.includes(null)){
                            let dir = 1;
                            if(node.position.universalX > otherNode.position.universalX){
                                dir = -1;
                            }
                            let dropNode = {position: {
                                universalX: node.position.universalX + 10*(dir),
                                universalY: node.position.universalY
                            }};
                            let dropArc = calculateJumpArc(dropNode, otherNode, 0, 1.5, 20, maxSpeed, maxSpeed);
                            let clear = isArcClear(dropArc);
                            if(clear && dy < 0){
                                node.dropConnections.push([otherNode.id, Math.abs((1)), type, xv, clear[1]]);
                            };
                        } else {
                            let jumpArc = calculateJumpArc(node, otherNode, jumpSpeed, gravity, 20, maxSpeed, maxSpeed);
                            let clear = isArcClear(jumpArc);
                            //console.log((node.position.universalY) + " " + otherNode.position.universalY);
                            if(clear && dy != 0 && !node.dropConnections.includes(otherNode.id)){
                                node.jumpConnections.push([otherNode.id, Math.abs((400)), type, xv, clear[1]]);
                            };
                        };
                    }
                };
            };
        };
    };
};

//DROP CONNECTIONS

//ARC NODES

function calculateJumpArc(start, target, jumpSpeed, gravity, steps = 20, maxSpeed = 5, speed = 5){
    let points = [];
    let maxHeight = (-(jumpSpeed**2)/(2*gravity));
    let dir = 1;
    if(target.position.universalX < start.position.universalX){
        dir = -1;
    }

    let timeFunc = (jumpV, dy1, dy2) => {
        if(jumpV != 0){
            return ((-jumpV-Math.sqrt(jumpV**2 - 2*(gravity)*(-dy1)))/gravity)+(Math.sqrt((2*dy2)/gravity));
        } else {
            return Math.sqrt((2*Math.abs(dy2))/gravity);
        };
    }

    let universalXFunc = (initialPos, xv, t) =>{
        return (initialPos + t*xv*dir);
    };

    let universalYFunc = (initialPos, jumpV, t) => {
        return (initialPos + ((jumpV*t) + (0.5*gravity*t**2)));
    };

    let hitTop = {};

    for(let i = 0; i < map.length; i++){
        let block = map[i];
        let dy = (block.universalY + block.height) - start.position.universalY;
        let timeToTop = timeFunc(jumpSpeed, dy, 0);

        let x2 = universalXFunc(start.position.universalX, speed, timeToTop);
        let y2 = start.position.universalY + dy -1;
        
        if(lineIntersectsLine(start.position.universalX, start.position.universalY, x2, y2, block.universalX, block.universalY + block.height, block.universalX + block.width, block.universalY + block.height)){
            hitTop.bool = true;
            hitTop.index = i;
            hitTop.dy = dy + 10;
            break;
        } else {
            hitTop.bool = false;
        };
    };

    if(hitTop.bool){
        let dy1 = hitTop.dy;
        let timeToTop = timeFunc(jumpSpeed, dy1, 0);

        points.push({ universalX: start.position.universalX, universalY: start.position.universalY});

        for(let i = 1; i < steps/2; i++){
            let t = i/(steps/2) * timeToTop;

            let universalX = universalXFunc(start.position.universalX, speed, t);
            let universalY = Math.round(universalYFunc(start.position.universalY, jumpSpeed, t));

            if(!lineIntersectsRect(points[points.length-1].universalX, points[points.length-1].universalY, universalX, universalY, map[hitTop.index])){
                points.push({ universalX, universalY });
            };
        };


        let start2 = points[points.length - 1];
        let dy2 = (map[hitTop.index].universalY + map[hitTop.index].height + 10) - target.position.universalY;
        let timeToBottom = timeFunc(0, 0, dy2);
        let dx2 = target.position.universalX - start2.universalX;
        let xv = Math.abs(dx2/timeToBottom);

        if(xv > maxSpeed){
            return 'tooFast';
        };

        for(let i = 1; i < steps/2; i++){
            let t = i/(steps/2) * timeToBottom;

            let universalX = universalXFunc(start2.universalX, xv, t);
            let universalY = Math.round(universalYFunc(start2.universalY, 0, t));

            if(universalY < target.position.universalY){
                points.push({ universalX, universalY });
            } else {
                break;
            };
        };
        if(points[points.length - 1].universalY != target.position.universalY){
            points.push({ universalX: target.position.universalX, universalY: target.position.universalY });
        };

        
    points.push({ universalX: target.position.universalX, universalY: target.position.universalY, hitTop: true });
        
    } else {
        let dy1 = maxHeight;
        let dy2 = target.position.universalY - (start.position.universalY + maxHeight);
        let dx = target.position.universalX - start.position.universalX;
        let timeToTarget = timeFunc(jumpSpeed, dy1, dy2);
        let xv = Math.abs(dx/timeToTarget);

        if(xv > maxSpeed){
            return 'tooFast';
        };

        for(let i = 0; i <= steps; i++){
            let t = (i/steps) * timeToTarget;

            let universalX = universalXFunc(start.position.universalX, xv, t);
            let universalY = Math.round(universalYFunc(start.position.universalY, jumpSpeed, t));

            points.push({ universalX, universalY });
        };

        if(Math.round(points[points.length - 1].universalX) != Math.round(target.position.universalX) || Math.round(points[points.length - 1].universalY) != Math.round(target.position.universalY)){
            return 'unreachable';
        };
    };
    return points;
};


function isArcClear(arcPoints) {
    if(arcPoints == 'tooFast' || arcPoints == 'unreachable'){
        return false;
    };
    for (let i = 0; i < arcPoints.length-1; i++){
        let segment = { start: arcPoints[i], end: arcPoints[i+1] };
        stroke('green');
        strokeWeight(1);
        line(segment.start.universalX + width/2 + mapDisplacementX, segment.start.universalY + height/2 + mapDisplacementY, segment.end.universalX + width/2 + mapDisplacementX, segment.end.universalY + height/2 + mapDisplacementY);
        for(let block of map){
            let rect = {
                universalX: block.universalX - mapDisplacementX,
                universalY: block.universalY - mapDisplacementY,
                width: block.width,
                height: block.height
            };
            if(pointInRect(segment.start, rect) || pointInRect(segment.end, rect) || lineIntersectsRect(segment.start.universalX, segment.start.universalY, segment.end.universalX, segment.end.universalY, rect)){
                stroke('red')
                line(segment.start.universalX + width/2 + mapDisplacementX, segment.start.universalY + height/2 + mapDisplacementY, segment.end.universalX + width/2 + mapDisplacementX, segment.end.universalY + height/2 + mapDisplacementY)
                return false;
            };
            
            if(lineIntersectsRect(segment.start.universalX + 10, segment.start.universalY, segment.end.universalX + 10, segment.end.universalY, rect) || lineIntersectsRect(segment.start.universalX - 10, segment.start.universalY, segment.end.universalX - 10, segment.end.universalY, rect)){
                return false;
            };
        };
    };

    if(arcPoints[arcPoints.length - 1].hitTop == true){
        return [true, true];
    };

    return [true, false];
};



//CAMERA FUNCTIONS
function camTo(fadeX, screenX, fadeY, screenY){

    //CAM X
    let fade = Math.floor(fadeX);
    if(player.camx != screenX){
        if(player.camx > screenX){
            fade *= -1;
        };
        player.camx += fade;
        player.screenX -= fade;
        player.x -= fade;
        mapDisplacementX -= fade;
        for(let block of map){
            block.universalX -= fade;
        };
        for(let enemy of enemies){
            enemy.universalX -= fade;
        }
        
        let diff = Math.abs(player.camx-screenX);
        if(diff < 3){
            if(player.camx > screenX){
                diff *= -1;
            };
            player.camx = screenX;
            player.screenX -= diff;
            player.x -= diff;
            mapDisplacementX -= diff;
            for(let block of map){
                block.universalX -= diff;
            };
            for(let enemy of enemies){
                enemy.universalX -= diff;
            }
        };
    };

    //CAM Y
    let fadeVert = Math.floor(fadeY)
    if(player.camy != screenY){
        if(player.camy > screenY){
            fadeVert *= -1;
        };
        player.camy += fadeVert;
        player.screenY -= fadeVert;
        player.y -= fadeVert;
        mapDisplacementY -= fadeVert;
        for(let block of map){
            block.universalY -= fadeVert;
        };
        for(let enemy of enemies){
            enemy.universalY -= fadeVert;
        }
        
        let diff = Math.abs(player.camy-screenY);
        if(diff < 3){
            if(player.camy > screenY){
                diff *= -1;
            };
            player.camy = screenY;
            player.screenY -= diff;
            player.y -= diff;
            mapDisplacementY -= diff;
            for(let block of map){
                block.universalY -= diff;
            };
            for(let enemy of enemies){
                enemy.universalY -= diff;
            }
        };
    };
};



//function drawNodePaths(){
//    for(let node of nodes){
//        fill('white')
//        textSize(10)
//        text(String(node.id), node.position.universalX + width/2 + mapDisplacementX, node.position.universalY + height/2 + mapDisplacementY)
//        //console.log(`${node.id}  ${node.jumpConnections}`);
//        for(let connection of node.jumpConnections){
//        //stroke('purple');
//        //strokeWeight(1);
//        //line(node.position.universalX + width/2 + mapDisplacementX, node.position.universalY + height/2 + mapDisplacementY, nodes[connection[0] - 1].position.universalX + width/2 + mapDisplacementX, nodes[connection[0] - 1].position.universalY + height/2 + mapDisplacementY);
//            //console.log(isArcClear(calculateJumpArc(node, nodes[connection - 1], -30, 1.5, 20, 5, 5)));
//            //console.log(`${node.id} ${connection}`)
//        };
//        for(let connection of node.dropConnections){
//            //stroke('yellow');
//            //strokeWeight(1);
//            //line(node.position.universalX + width/2 + mapDisplacementX, node.position.universalY + height/2 + mapDisplacementY, nodes[connection[0] - 1].position.universalX + width/2 + mapDisplacementX, nodes[connection[0] - 1].position.universalY + height/2 + mapDisplacementY);
//            //console.log(isArcClear(calculateJumpArc(node, nodes[connection - 1], 0, 1.5, 20, 5, 5)));
//            //console.log(isArcClear(calculateJumpArc(node, nodes[connection - 1], 0, 1.5, 20, 5, 5)));
//            //let dir = 1;
//            //            if(node.position.universalX > nodes[connection-1].position.universalX){
//            //                dir = -1;
//            //            }
//            //            let dropNode = {position: {
//            //                universalX: node.position.universalX + 10*(dir),
//            //                universalY: node.position.universalY
//            //            }};
//            //            //console.log(dropArc);
//            //            //console.log(node.id);
//            //            let dropArc = calculateJumpArc(dropNode, nodes[connection-1], 0, 1.5);
//            //isArcClear(dropArc);
//        }
//    };
//};
