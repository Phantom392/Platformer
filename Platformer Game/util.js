//DISTANCE BETWEEN TWO OBJECTS CENTERS
function distance(obj1, obj2, range){
    if(Math.sqrt(((obj1.universalX + obj1.width/2) - (obj2.universalX + obj2.width/2))**2 + ((obj1.universalY + obj1.height/2) - (obj2.universalY + obj2.height/2))**2) < range){
        return true
    }
};

//ENEMY SIGHT
function canSee(enemy, obstacles, player){
    for (let obstacle of obstacles) {
        if (lineIntersectsRect(enemy.universalX, enemy.universalY, player.universalX, player.universalY, obstacle)) {
            return false;
        }
    }
    if(distance(player, enemy, enemy.range)){
        return true;
    } else {
        return false;
    };
    
};


//POINT OR LINE IN RECT
function pointInRect(point, rect){
    if((point.universalX < rect.universalX + rect.width) && (point.universalX > rect.universalX) && (point.universalY > rect.universalY) && (point.universalY < rect.universalY + rect.height)){
        return true;
    } else {
        return false;
    };
};

function lineIntersectsRect(x1, y1, x2, y2, rect){
    const { universalX, universalY, width, height } = rect;

    const edges = [
        { x1: universalX, y1: universalY, x2: universalX + width, y2: universalY }, //TOP
        { x1: universalX, y1: universalY, x2: universalX, y2: universalY + height }, //LEFT
        { x1: universalX + width, y1: universalY, x2: universalX + width, y2: universalY + height }, //RIGHT
        { x1: universalX, y1: universalY + height, x2: universalX + width, y2: universalY + height } //BOTTOM
    ];

    for (let edge of edges) {
        if (lineIntersectsLine(x1, y1, x2, y2, edge.x1, edge.y1, edge.x2, edge.y2)) {
            return true;
        }
    }
    return false;
};

function lineIntersectsLine(x1, y1, x2, y2, x3, y3, x4, y4) {
    let det = (x2 - x1) * (y4 - y3) - (x4 - x3) * (y2 - y1);
    if (det === 0) {
      return false;
    } else {
      let lambda = ((y4 - y3) * (x4 - x1) + (x3 - x4) * (y4 - y1)) / det;
      let gamma = ((y1 - y2) * (x4 - x1) + (x2 - x1) * (y4 - y1)) / det;
      return (0 < lambda && lambda < 1) && (0 < gamma && gamma < 1);
    };
};
//END ENEMY SIGHT


function aStar(graph, start, target, enemy, nodes){
    let openSet = [{ node: start, f: 0, path: [start] }];
    let gScores = { [start]: 0 };

    while (openSet.length > 0) {

        openSet.sort((a, b) => a.f - b.f);
        let current = openSet.shift();
        
        if (current.node === target) {
            return { path: current.path, cost: gScores[target] };
        };
        //console.log(current);
        //console.log(current.node)
        //console.log(graph[current.node]);
        
        for (let [neighbor, cost] of graph[current.node]) {
            let tentativeG = gScores[current.node] + cost;

            
            if (!(neighbor in gScores) || tentativeG < gScores[neighbor]) {
                gScores[neighbor] = tentativeG;
                let fScore = tentativeG + heuristic(neighbor, target, nodes);
                openSet.push({ node: neighbor, f: fScore, path: [...current.path, neighbor] });
            };
        };
    };

    // If no path is found
    return { path: [], cost: Infinity };
};

function heuristic(start, target, nodes){
    if(start != null && target != null){
        return (Math.abs(nodes[start-1].position.universalX - nodes[target-1].position.universalX) + Math.abs(nodes[start-1].position.universalY - nodes[target-1].position.universalY));
    } else {
        return Infinity;
    };
};

function getNodeAtEntity(entity, nodes, mapDisplacementX, mapDisplacementY){
    
    let shortest = [Infinity, 0];

    for(let node of nodes){
        if(node.connections.length != 0){
            let nodePos = {
                universalX: node.position.universalX + width/2 + mapDisplacementX,
                universalY: node.position.universalY + height/2 + mapDisplacementY
            };
    
            let entityPos = {
                universalX: entity.universalX + width/2 + mapDisplacementX,
                universalY: entity.universalY + height/2 + mapDisplacementY
            };
            let dist = Math.sqrt(Math.abs(entityPos.universalX - nodePos.universalX)**2 + Math.abs(entityPos.universalY - nodePos.universalY)**2);
            if(dist < shortest[0] && entityPos.universalY < nodePos.universalY){
                shortest = [dist, node.id];
            }
        };
    };
    return shortest[1];
};

export { distance, canSee, lineIntersectsLine, lineIntersectsRect, pointInRect, aStar, getNodeAtEntity };