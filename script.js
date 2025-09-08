class PolygonDrawer {
    constructor() {
        this.canvas = document.getElementById('polygon-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.zoomLevel = 1;
        this.offsetX = 0;
        this.offsetY = 0;
        this.isDragging = false;
        this.dragStart = { x: 0, y: 0 };
        this.mmToPixel = 3.78; // 10mm = 37.8 pixels (approximately)
        this.uploadedData = null; // 업로드된 데이터 저장
        
        this.initializeEventListeners();
        this.generateDiagonalInputs(); // 초기 지름 입력칸 생성
        this.centerCanvas();
        this.updateActualSize(); // 초기 실제 크기 표시
    }

    initializeEventListeners() {
        // 입력칸 생성 버튼
        document.getElementById('generate-inputs').addEventListener('click', () => {
            this.generateDiagonalInputs();
        });

        // N값 변경시 실시간 업데이트
        document.getElementById('n-value').addEventListener('input', () => {
            this.updateTotalSides();
        });

        // 도형 그리기 버튼
        document.getElementById('draw-polygon').addEventListener('click', () => {
            this.drawPolygon();
        });

        // 지우기 버튼
        document.getElementById('clear-canvas').addEventListener('click', () => {
            this.clearCanvas();
        });

        // 확대/축소 버튼들
        document.getElementById('zoom-in').addEventListener('click', () => {
            this.zoom(1.2);
        });

        document.getElementById('zoom-out').addEventListener('click', () => {
            this.zoom(0.8);
        });

        document.getElementById('zoom-reset').addEventListener('click', () => {
            this.resetZoom();
        });

        // 마우스 휠 확대/축소
        this.canvas.addEventListener('wheel', (e) => {
            e.preventDefault();
            const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
            this.zoom(zoomFactor);
        });

        // 캔버스 드래그
        this.canvas.addEventListener('mousedown', (e) => {
            this.isDragging = true;
            this.dragStart.x = e.clientX - this.offsetX;
            this.dragStart.y = e.clientY - this.offsetY;
            this.canvas.style.cursor = 'grabbing';
        });

        this.canvas.addEventListener('mousemove', (e) => {
            if (this.isDragging) {
                this.offsetX = e.clientX - this.dragStart.x;
                this.offsetY = e.clientY - this.dragStart.y;
                this.redraw();
            }
        });

        this.canvas.addEventListener('mouseup', () => {
            this.isDragging = false;
            this.canvas.style.cursor = 'grab';
        });

        this.canvas.addEventListener('mouseleave', () => {
            this.isDragging = false;
            this.canvas.style.cursor = 'grab';
        });

        // Enter 키로 도형 그리기
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                this.drawPolygon();
            }
        });

        // 파일 업로드 이벤트
        document.getElementById('file-upload-btn').addEventListener('click', () => {
            document.getElementById('file-input').click();
        });

        document.getElementById('file-input').addEventListener('change', (e) => {
            this.handleFileUpload(e);
        });

        // 데이터 적용 버튼
        document.getElementById('apply-data').addEventListener('click', () => {
            this.applyThicknessData();
        });

        // 샘플 데이터 생성 버튼
        document.getElementById('create-sample-data').addEventListener('click', () => {
            this.createSampleData();
        });
    }

    updateTotalSides() {
        const n = parseInt(document.getElementById('n-value').value);
        const totalSides = 2 * n;
        document.getElementById('total-sides').textContent = totalSides;
    }

    generateDiagonalInputs() {
        const n = parseInt(document.getElementById('n-value').value);
        
        // N값 제한을 동적으로 조정 (업로드된 데이터가 있으면 더 큰 값도 허용)
        const maxN = this.uploadedData ? Math.max(10, this.uploadedData.data.length) : 10;
        
        if (n < 3 || n > maxN) {
            alert(`N값은 3 이상 ${maxN} 이하여야 합니다.`);
            return;
        }

        this.updateTotalSides();

        const container = document.getElementById('diagonals-container');
        container.innerHTML = '';

        for (let i = 1; i <= n; i++) {
            const diagonalDiv = document.createElement('div');
            diagonalDiv.className = 'side-input';
            
            diagonalDiv.innerHTML = `
                <label>지름 ${i}:</label>
                <input type="number" id="diagonal-${i}" min="0.1" step="0.1" placeholder="길이" value="80">
                <span class="unit">mm</span>
            `;
            
            container.appendChild(diagonalDiv);
        }

        // 입력값 변경시 실시간 그리기 (옵션)
        const inputs = container.querySelectorAll('input');
        inputs.forEach(input => {
            input.addEventListener('input', () => {
                // 실시간 그리기를 원하면 주석 해제
                // this.drawPolygon();
            });
        });
    }

    getDiagonalLengths() {
        const n = parseInt(document.getElementById('n-value').value);
        const diagonals = [];
        
        for (let i = 1; i <= n; i++) {
            const input = document.getElementById(`diagonal-${i}`);
            const value = parseFloat(input.value);
            
            if (isNaN(value) || value <= 0) {
                throw new Error(`지름 ${i}의 길이를 올바르게 입력해주세요.`);
            }
            
            diagonals.push(value);
        }
        
        return diagonals;
    }

    calculate2NPolygonPoints(diagonals) {
        const n = diagonals.length;
        const totalSides = 2 * n;
        const points = [];
        
        if (n < 3) return points;
        
        // 2N각형을 지름 길이를 기반으로 계산
        // 입력값을 지름으로 인식하고, 중심에서 각 꼭짓점까지의 거리(반지름)는 지름의 절반
        const centerX = 0;
        const centerY = 0;
        
        // 각 지름을 사용하여 점들을 배치 (반지름은 지름의 절반)
        for (let i = 0; i < totalSides; i++) {
            // 각 점의 각도 (2π를 2N등분)
            const angle = (2 * Math.PI * i) / totalSides;
            
            // 해당 점에 대응하는 지름 인덱스 (N개의 지름을 순환)
            const diagonalIndex = i % n;
            // 입력값을 지름으로 인식하여 반지름은 절반으로 계산
            const radius = (diagonals[diagonalIndex] / 2) * this.mmToPixel;
            
            // 극좌표를 직교좌표로 변환
            const x = centerX + radius * Math.cos(angle);
            const y = centerY + radius * Math.sin(angle);
            
            points.push({ x, y });
        }
        
        return points;
    }

    calculateExteriorAngle(sides, index, n) {
        // 변의 길이가 다른 다각형의 경우, 복잡한 계산이 필요합니다.
        // 여기서는 단순화된 방법을 사용합니다.
        // 더 정확한 계산을 위해서는 코사인 법칙 등을 사용해야 합니다.
        
        if (this.isRegularPolygon(sides)) {
            // 정다각형인 경우
            return (2 * Math.PI) / n;
        } else {
            // 불규칙 다각형인 경우 - 근사값 사용
            // 실제로는 더 복잡한 기하학적 계산이 필요합니다
            return (2 * Math.PI) / n;
        }
    }

    isRegularPolygon(sides) {
        if (sides.length <= 1) return true;
        const firstSide = sides[0];
        return sides.every(side => Math.abs(side - firstSide) < 0.01);
    }

    // 더 정확한 다각형 그리기를 위한 대체 방법
    calculatePolygonPointsAlternative(sides) {
        const n = sides.length;
        const points = [];
        
        if (n < 3) return points;
        
        // 첫 번째 점
        points.push({ x: 0, y: 0 });
        
        if (n === 3) {
            // 삼각형의 경우 - 정확한 계산
            const [a, b, c] = sides.map(s => s * this.mmToPixel);
            
            // 첫 번째 변을 x축에 배치
            points.push({ x: a, y: 0 });
            
            // 세 번째 점을 코사인 법칙으로 계산
            const cosC = (a * a + b * b - c * c) / (2 * a * b);
            const sinC = Math.sqrt(1 - cosC * cosC);
            
            if (isNaN(sinC)) {
                throw new Error('입력된 변의 길이로는 삼각형을 만들 수 없습니다.');
            }
            
            points.push({
                x: b * cosC,
                y: b * sinC
            });
            
        } else {
            // 4각형 이상의 경우 - 근사적 방법
            let currentX = 0;
            let currentY = 0;
            let currentAngle = 0;
            
            for (let i = 0; i < n - 1; i++) {
                const sideLength = sides[i] * this.mmToPixel;
                currentX += sideLength * Math.cos(currentAngle);
                currentY += sideLength * Math.sin(currentAngle);
                points.push({ x: currentX, y: currentY });
                
                // 외각 계산 (균등 분할)
                currentAngle += (2 * Math.PI) / n;
            }
        }
        
        return points;
    }

    drawPolygon() {
        try {
            const diagonals = this.getDiagonalLengths();
            const points = this.calculate2NPolygonPoints(diagonals);
            
            if (points.length < 6) {
                throw new Error('최소 6개의 점이 필요합니다 (2N각형, N≥3).');
            }
            
            this.clearCanvas();
            this.drawGrid();
            this.drawPolygonShape(points);
            this.drawDiagonalLabels(points, diagonals);
            
        } catch (error) {
            alert(error.message);
        }
    }

    drawGrid() {
        this.ctx.save();
        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
        
        const gridSize = 20 * this.zoomLevel;
        const width = this.canvas.width;
        const height = this.canvas.height;
        
        this.ctx.strokeStyle = '#f0f0f0';
        this.ctx.lineWidth = 1;
        
        // 수직선
        for (let x = (this.offsetX % gridSize); x < width; x += gridSize) {
            this.ctx.beginPath();
            this.ctx.moveTo(x, 0);
            this.ctx.lineTo(x, height);
            this.ctx.stroke();
        }
        
        // 수평선
        for (let y = (this.offsetY % gridSize); y < height; y += gridSize) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, y);
            this.ctx.lineTo(width, y);
            this.ctx.stroke();
        }
        
        // 실제 크기 기준선 그리기 (100mm)
        this.drawActualSizeReference();
        
        this.ctx.restore();
    }

    // 실제 크기 기준선 그리기
    drawActualSizeReference() {
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        
        // 100mm 기준선 길이 (픽셀)
        const referenceLength = 100 * this.mmToPixel * this.zoomLevel;
        
        // 기준선 그리기 (수평)
        this.ctx.strokeStyle = '#ff6b6b';
        this.ctx.lineWidth = 3;
        this.ctx.setLineDash([10, 5]);
        
        const startX = centerX - referenceLength / 2;
        const endX = centerX + referenceLength / 2;
        const lineY = centerY + 50;
        
        this.ctx.beginPath();
        this.ctx.moveTo(startX, lineY);
        this.ctx.lineTo(endX, lineY);
        this.ctx.stroke();
        
        // 기준선 라벨
        this.ctx.setLineDash([]);
        this.ctx.fillStyle = '#ff6b6b';
        this.ctx.font = 'bold 14px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'bottom';
        this.ctx.fillText('100mm 기준선', centerX, lineY - 10);
        
        // 화살표 그리기
        this.ctx.fillStyle = '#ff6b6b';
        this.ctx.beginPath();
        this.ctx.moveTo(startX, lineY - 5);
        this.ctx.lineTo(startX + 10, lineY);
        this.ctx.lineTo(startX, lineY + 5);
        this.ctx.closePath();
        this.ctx.fill();
        
        this.ctx.beginPath();
        this.ctx.moveTo(endX, lineY - 5);
        this.ctx.lineTo(endX - 10, lineY);
        this.ctx.lineTo(endX, lineY + 5);
        this.ctx.closePath();
        this.ctx.fill();
    }

    drawPolygonShape(points) {
        this.ctx.save();
        
        // 변환 적용
        this.ctx.translate(this.offsetX + this.canvas.width / 2, this.offsetY + this.canvas.height / 2);
        this.ctx.scale(this.zoomLevel, this.zoomLevel);
        
        // 도형 그리기
        this.ctx.beginPath();
        this.ctx.moveTo(points[0].x, points[0].y);
        
        for (let i = 1; i < points.length; i++) {
            this.ctx.lineTo(points[i].x, points[i].y);
        }
        
        this.ctx.closePath();
        
        // 채우기
        this.ctx.fillStyle = 'rgba(102, 126, 234, 0.2)';
        this.ctx.fill();
        
        // 테두리
        this.ctx.strokeStyle = '#667eea';
        this.ctx.lineWidth = 3 / this.zoomLevel;
        this.ctx.stroke();
        
        // 꼭짓점 표시
        this.ctx.fillStyle = '#764ba2';
        points.forEach(point => {
            this.ctx.beginPath();
            this.ctx.arc(point.x, point.y, 4 / this.zoomLevel, 0, 2 * Math.PI);
            this.ctx.fill();
        });
        
        this.ctx.restore();
    }

    drawDiagonalLabels(points, diagonals) {
        this.ctx.save();
        
        this.ctx.translate(this.offsetX + this.canvas.width / 2, this.offsetY + this.canvas.height / 2);
        this.ctx.scale(this.zoomLevel, this.zoomLevel);
        
        this.ctx.fillStyle = '#333';
        this.ctx.font = `${11 / this.zoomLevel}px Arial`;
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        
        const n = diagonals.length;
        const centerX = 0;
        const centerY = 0;
        
        // 1. 지름 그리기 및 라벨 표시
        for (let i = 0; i < n; i++) {
            // 지름에 해당하는 점들 찾기 (2개씩 건너뛰며)
            const point1 = points[i * 2];
            const point2 = points[((i * 2) + n) % points.length];
            
            // 지름 그리기
            this.ctx.strokeStyle = 'rgba(118, 75, 162, 0.4)';
            this.ctx.lineWidth = 2 / this.zoomLevel;
            this.ctx.setLineDash([5 / this.zoomLevel, 5 / this.zoomLevel]);
            this.ctx.beginPath();
            this.ctx.moveTo(point1.x, point1.y);
            this.ctx.lineTo(point2.x, point2.y);
            this.ctx.stroke();
            this.ctx.setLineDash([]);
            
            // 지름 중점에 길이 표시
            const midX = (point1.x + point2.x) / 2;
            const midY = (point1.y + point2.y) / 2;
            
            // 실제 지름 길이 계산
            const actualLength = Math.sqrt((point2.x - point1.x) ** 2 + (point2.y - point1.y) ** 2) / this.mmToPixel;
            
            // 배경 원
            this.ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
            this.ctx.beginPath();
            this.ctx.arc(midX, midY, 20 / this.zoomLevel, 0, 2 * Math.PI);
            this.ctx.fill();
            
            this.ctx.strokeStyle = '#764ba2';
            this.ctx.lineWidth = 1 / this.zoomLevel;
            this.ctx.stroke();
            
            // 텍스트
            this.ctx.fillStyle = '#764ba2';
            this.ctx.font = `${10 / this.zoomLevel}px Arial`;
            this.ctx.fillText(`지름${i+1}`, midX, midY - 6 / this.zoomLevel);
            this.ctx.fillText(`${diagonals[i]}mm`, midX, midY + 6 / this.zoomLevel);
        }
        
        // 2. 변의 길이 표시
        for (let i = 0; i < points.length; i++) {
            const current = points[i];
            const next = points[(i + 1) % points.length];
            
            // 변의 길이 계산
            const sideLength = Math.sqrt((next.x - current.x) ** 2 + (next.y - current.y) ** 2) / this.mmToPixel;
            
            // 변의 중점
            const midX = (current.x + next.x) / 2;
            const midY = (current.y + next.y) / 2;
            
            // 변에 수직인 방향으로 라벨 위치 조정
            const angle = Math.atan2(next.y - current.y, next.x - current.x);
            const perpAngle = angle + Math.PI / 2;
            const offset = 25 / this.zoomLevel;
            
            const labelX = midX + Math.cos(perpAngle) * offset;
            const labelY = midY + Math.sin(perpAngle) * offset;
            
            // 배경 사각형
            this.ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
            this.ctx.fillRect(labelX - 15 / this.zoomLevel, labelY - 8 / this.zoomLevel, 
                             30 / this.zoomLevel, 16 / this.zoomLevel);
            
            this.ctx.strokeStyle = '#667eea';
            this.ctx.lineWidth = 0.5 / this.zoomLevel;
            this.ctx.strokeRect(labelX - 15 / this.zoomLevel, labelY - 8 / this.zoomLevel, 
                               30 / this.zoomLevel, 16 / this.zoomLevel);
            
            // 변 길이 텍스트
            this.ctx.fillStyle = '#667eea';
            this.ctx.font = `${9 / this.zoomLevel}px Arial`;
            this.ctx.fillText(`${sideLength.toFixed(1)}mm`, labelX, labelY);
        }
        
        // 3. 중심에서 각 꼭짓점까지의 반지름 표시
        points.forEach((point, index) => {
            // 반지름 선 그리기
            this.ctx.strokeStyle = 'rgba(102, 126, 234, 0.3)';
            this.ctx.lineWidth = 1 / this.zoomLevel;
            this.ctx.beginPath();
            this.ctx.moveTo(centerX, centerY);
            this.ctx.lineTo(point.x, point.y);
            this.ctx.stroke();
            
            // 반지름 길이 계산
            const radiusLength = Math.sqrt(point.x ** 2 + point.y ** 2) / this.mmToPixel;
            
            // 반지름 중점에 길이 표시
            const midX = point.x * 0.7;
            const midY = point.y * 0.7;
            
            // 배경 원
            this.ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
            this.ctx.beginPath();
            this.ctx.arc(midX, midY, 12 / this.zoomLevel, 0, 2 * Math.PI);
            this.ctx.fill();
            
            this.ctx.strokeStyle = '#667eea';
            this.ctx.lineWidth = 0.5 / this.zoomLevel;
            this.ctx.stroke();
            
            // 반지름 길이 텍스트
            this.ctx.fillStyle = '#667eea';
            this.ctx.font = `${8 / this.zoomLevel}px Arial`;
            this.ctx.fillText(`R${radiusLength.toFixed(1)}`, midX, midY);
        });
        
        // 4. 중심점 표시
        this.ctx.fillStyle = '#667eea';
        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY, 6 / this.zoomLevel, 0, 2 * Math.PI);
        this.ctx.fill();
        
        // 중심점 라벨
        this.ctx.fillStyle = 'white';
        this.ctx.font = `${10 / this.zoomLevel}px Arial`;
        this.ctx.fillText('중심', centerX, centerY);
        
        // 5. 꼭짓점 번호 표시
        this.ctx.fillStyle = 'white';
        this.ctx.strokeStyle = '#667eea';
        points.forEach((point, index) => {
            this.ctx.beginPath();
            this.ctx.arc(point.x, point.y, 12 / this.zoomLevel, 0, 2 * Math.PI);
            this.ctx.fill();
            this.ctx.lineWidth = 1 / this.zoomLevel;
            this.ctx.stroke();
            
            this.ctx.fillStyle = '#667eea';
            this.ctx.font = `${10 / this.zoomLevel}px Arial`;
            this.ctx.fillText((index + 1).toString(), point.x, point.y);
        });
        
        this.ctx.restore();
    }

    zoom(factor) {
        const oldZoom = this.zoomLevel;
        this.zoomLevel *= factor;
        
        // 줌 레벨 제한
        this.zoomLevel = Math.max(0.1, Math.min(5, this.zoomLevel));
        
        // 줌 중심점을 캔버스 중앙으로 조정
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        
        this.offsetX = centerX - (centerX - this.offsetX) * (this.zoomLevel / oldZoom);
        this.offsetY = centerY - (centerY - this.offsetY) * (this.zoomLevel / oldZoom);
        
        this.updateZoomLevel();
        this.redraw();
    }

    resetZoom() {
        this.zoomLevel = 1;
        this.centerCanvas();
        this.updateZoomLevel();
        this.redraw();
    }

    centerCanvas() {
        this.offsetX = 0;
        this.offsetY = 0;
    }

    updateZoomLevel() {
        document.getElementById('zoom-level').textContent = `${Math.round(this.zoomLevel * 100)}%`;
        this.updateActualSize();
    }

    // 실제 크기 업데이트
    updateActualSize() {
        // 캔버스에서 100mm에 해당하는 픽셀 길이 계산
        const referenceLength = 100; // 100mm 기준
        const referencePixels = referenceLength * this.mmToPixel; // 픽셀로 변환
        const actualPixels = referencePixels * this.zoomLevel; // 줌 레벨 적용
        
        // 실제 크기 계산 (픽셀을 다시 mm로 변환)
        const actualSize = actualPixels / this.mmToPixel;
        
        document.getElementById('actual-size').textContent = `${actualSize.toFixed(1)}mm`;
    }

    clearCanvas() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.drawGrid();
    }

    redraw() {
        // 현재 그려진 도형이 있다면 다시 그리기
        try {
            const diagonals = this.getDiagonalLengths();
            const points = this.calculate2NPolygonPoints(diagonals);
            
            if (points.length >= 6) {
                this.clearCanvas();
                this.drawGrid();
                this.drawPolygonShape(points);
                this.drawDiagonalLabels(points, diagonals);
            } else {
                this.clearCanvas();
            }
        } catch (error) {
            this.clearCanvas();
        }
    }

    // 파일 업로드 처리
    handleFileUpload(event) {
        const file = event.target.files[0];
        if (!file) return;

        // 파일명 표시
        document.getElementById('file-name').textContent = file.name;

        // 파일 읽기
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const csvData = e.target.result;
                this.parseCSVData(csvData);
            } catch (error) {
                alert('파일을 읽는 중 오류가 발생했습니다: ' + error.message);
            }
        };
        reader.readAsText(file, 'UTF-8');
    }

    // CSV 데이터 파싱
    parseCSVData(csvText) {
        try {
            console.log('CSV 파싱 시작');
            
            const lines = csvText.trim().split('\n');
            console.log('총 라인 수:', lines.length);
            
            if (lines.length < 2) {
                throw new Error('데이터가 충분하지 않습니다.');
            }

            // 헤더 파싱 (더 견고한 파싱)
            const headerLine = lines[0].trim();
            const headers = this.parseCSVLine(headerLine);
            console.log('파싱된 헤더:', headers);
            
            // 데이터 행 파싱
            const data = [];
            for (let i = 1; i < lines.length; i++) {
                const line = lines[i].trim();
                if (line) { // 빈 라인 건너뛰기
                    const values = this.parseCSVLine(line);
                    if (values.length === headers.length) {
                        const row = {};
                        headers.forEach((header, index) => {
                            row[header] = values[index];
                        });
                        data.push(row);
                    } else {
                        console.warn(`라인 ${i + 1}: 컬럼 수가 맞지 않음 (${values.length} vs ${headers.length})`);
                    }
                }
            }

            console.log('파싱된 데이터 행 수:', data.length);

            this.uploadedData = {
                headers: headers,
                data: data
            };

            this.displayData();
            console.log('파일 업로드 완료:', this.uploadedData);

        } catch (error) {
            console.error('CSV 파싱 오류:', error);
            alert('CSV 파일 파싱 중 오류가 발생했습니다: ' + error.message);
        }
    }

    // CSV 라인 파싱 (쉼표로 분리하되 따옴표 처리)
    parseCSVLine(line) {
        const result = [];
        let current = '';
        let inQuotes = false;
        
        for (let i = 0; i < line.length; i++) {
            const char = line[i];
            
            if (char === '"') {
                inQuotes = !inQuotes;
            } else if (char === ',' && !inQuotes) {
                result.push(current.trim());
                current = '';
            } else {
                current += char;
            }
        }
        
        result.push(current.trim());
        return result;
    }

    // 데이터 표시
    displayData() {
        if (!this.uploadedData) {
            console.log('업로드된 데이터가 없습니다.');
            return;
        }

        console.log('데이터 표시 시작:', this.uploadedData);

        const table = document.getElementById('data-table');
        const dataDisplay = document.getElementById('data-display');
        
        if (!table || !dataDisplay) {
            console.error('테이블 또는 데이터 표시 요소를 찾을 수 없습니다.');
            return;
        }
        
        // 테이블 헤더 생성
        let tableHTML = '<thead><tr>';
        this.uploadedData.headers.forEach(header => {
            tableHTML += `<th>${header}</th>`;
        });
        tableHTML += '</tr></thead>';

        // 테이블 바디 생성
        tableHTML += '<tbody>';
        this.uploadedData.data.forEach((row, index) => {
            tableHTML += '<tr>';
            this.uploadedData.headers.forEach(header => {
                const value = row[header] || '';
                tableHTML += `<td>${value}</td>`;
            });
            tableHTML += '</tr>';
        });
        tableHTML += '</tbody>';

        table.innerHTML = tableHTML;
        dataDisplay.style.display = 'block';

        console.log('테이블 렌더링 완료');

        // 차트 그리기 (약간의 지연을 두고)
        setTimeout(() => {
            this.drawThicknessChart();
        }, 200);

        // 데이터 연동 섹션 표시
        this.showDataIntegration();

        // 자동 적용 옵션이 체크되어 있으면 자동으로 데이터 적용
        const autoApply = document.getElementById('auto-apply-data').checked;
        if (autoApply) {
            setTimeout(() => {
                const thicknessData = this.getThicknessData();
                if (thicknessData && thicknessData.length > 0) {
                    document.getElementById('use-thickness-data').checked = true;
                    this.applyThicknessData();
                }
            }, 1000);
        }
    }

    // 업로드된 데이터에서 Thickness 값들을 가져오기
    getThicknessData() {
        if (!this.uploadedData) return null;
        
        const thicknessColumn = this.uploadedData.headers.find(header => 
            header.toLowerCase().includes('thickness')
        );
        
        if (!thicknessColumn) return null;
        
        return this.uploadedData.data.map(row => {
            const value = parseFloat(row[thicknessColumn]);
            return isNaN(value) ? 0 : value;
        }).filter(value => value > 0);
    }

    // Thickness 데이터 차트 그리기
    drawThicknessChart() {
        const thicknessData = this.getThicknessData();
        if (!thicknessData || thicknessData.length === 0) {
            console.log('Thickness 데이터가 없어서 차트를 그릴 수 없습니다.');
            return;
        }

        console.log('차트 그리기 시작:', thicknessData);

        const canvas = document.getElementById('thickness-chart');
        if (!canvas) {
            console.error('차트 캔버스를 찾을 수 없습니다.');
            return;
        }

        const ctx = canvas.getContext('2d');
        
        // 캔버스 크기 설정 (고정 크기 사용)
        const canvasWidth = 400;
        const canvasHeight = 200;
        canvas.width = canvasWidth;
        canvas.height = canvasHeight;
        
        // 차트 영역 설정
        const padding = 40;
        const chartWidth = canvas.width - padding * 2;
        const chartHeight = canvas.height - padding * 2;
        
        // 데이터 정규화
        const maxValue = Math.max(...thicknessData);
        const minValue = Math.min(...thicknessData);
        const valueRange = maxValue - minValue;
        
        // 배경 지우기
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // 배경 그리기
        ctx.fillStyle = '#f8f9fa';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // 격자 그리기
        ctx.strokeStyle = '#e9ecef';
        ctx.lineWidth = 1;
        
        // 수평 격자
        for (let i = 0; i <= 5; i++) {
            const y = padding + (chartHeight / 5) * i;
            ctx.beginPath();
            ctx.moveTo(padding, y);
            ctx.lineTo(padding + chartWidth, y);
            ctx.stroke();
        }
        
        // 수직 격자
        for (let i = 0; i <= thicknessData.length; i++) {
            const x = padding + (chartWidth / thicknessData.length) * i;
            ctx.beginPath();
            ctx.moveTo(x, padding);
            ctx.lineTo(x, padding + chartHeight);
            ctx.stroke();
        }
        
        // 데이터 포인트 그리기
        if (thicknessData.length > 1) {
            ctx.strokeStyle = '#667eea';
            ctx.lineWidth = 2;
            ctx.beginPath();
            
            thicknessData.forEach((value, index) => {
                const x = padding + (chartWidth / (thicknessData.length - 1)) * index;
                const normalizedValue = valueRange > 0 ? (value - minValue) / valueRange : 0.5;
                const y = padding + chartHeight - (normalizedValue * chartHeight);
                
                if (index === 0) {
                    ctx.moveTo(x, y);
                } else {
                    ctx.lineTo(x, y);
                }
            });
            ctx.stroke();
        }
        
        // 데이터 포인트 원 그리기
        ctx.fillStyle = '#667eea';
        thicknessData.forEach((value, index) => {
            const x = padding + (chartWidth / Math.max(1, thicknessData.length - 1)) * index;
            const normalizedValue = valueRange > 0 ? (value - minValue) / valueRange : 0.5;
            const y = padding + chartHeight - (normalizedValue * chartHeight);
            
            ctx.beginPath();
            ctx.arc(x, y, 4, 0, 2 * Math.PI);
            ctx.fill();
        });
        
        // Y축 라벨 그리기
        ctx.fillStyle = '#666';
        ctx.font = '12px Arial';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        
        for (let i = 0; i <= 5; i++) {
            const value = minValue + (valueRange / 5) * i;
            const y = padding + (chartHeight / 5) * i;
            ctx.fillText(value.toFixed(1), padding - 10, y);
        }
        
        // X축 라벨 그리기
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        
        thicknessData.forEach((value, index) => {
            const x = padding + (chartWidth / Math.max(1, thicknessData.length - 1)) * index;
            ctx.fillText((index + 1).toString(), x, padding + chartHeight + 10);
        });
        
        // 제목 그리기
        ctx.fillStyle = '#333';
        ctx.font = 'bold 14px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText('Thickness 데이터', canvas.width / 2, 10);

        console.log('차트 그리기 완료');
    }

    // 데이터 연동 섹션 표시
    showDataIntegration() {
        const thicknessData = this.getThicknessData();
        if (thicknessData && thicknessData.length > 0) {
            document.getElementById('data-integration').style.display = 'block';
        }
    }

    // Thickness 데이터를 지름 길이로 적용
    applyThicknessData() {
        const useThicknessData = document.getElementById('use-thickness-data').checked;
        
        if (!useThicknessData) return;
        
        const thicknessData = this.getThicknessData();
        if (!thicknessData || thicknessData.length === 0) {
            alert('Thickness 데이터가 없습니다.');
            return;
        }

        // N값을 Thickness 데이터 개수에 맞게 조정
        const n = thicknessData.length;
        document.getElementById('n-value').value = n;
        this.updateTotalSides();
        
        // 지름 입력칸 생성
        this.generateDiagonalInputs();
        
        // 약간의 지연을 두고 데이터 적용 (DOM 업데이트 완료 후)
        setTimeout(() => {
            // Thickness 데이터를 지름 입력칸에 적용 (10배 적용)
            thicknessData.forEach((value, index) => {
                const input = document.getElementById(`diagonal-${index + 1}`);
                if (input) {
                    input.value = value * 10;
                }
            });

            // 자동으로 도형 그리기
            this.drawPolygon();

            alert(`${thicknessData.length}개의 Thickness 데이터가 지름 길이로 적용되고 도형이 그려졌습니다.`);
        }, 100);
    }

    // 샘플 데이터 생성
    createSampleData() {
        const sampleData = {
            headers: ['set_no', 'index', 'timestamp', 'Thickness', 'status', 'subtrate'],
            data: [
                { set_no: '1', index: '1', timestamp: '2013-05-16 15:52:47', Thickness: '5.1', status: "' '", subtrate: 'F' },
                { set_no: '1', index: '2', timestamp: '2013-05-16 15:52:47', Thickness: '5.2', status: "' '", subtrate: 'F' },
                { set_no: '1', index: '3', timestamp: '2013-05-16 15:52:47', Thickness: '5.0', status: "' '", subtrate: 'F' },
                { set_no: '1', index: '4', timestamp: '2013-05-16 15:52:47', Thickness: '5.0', status: "' '", subtrate: 'F' },
                { set_no: '1', index: '5', timestamp: '2013-05-16 15:52:47', Thickness: '5.0', status: "' '", subtrate: 'F' },
                { set_no: '1', index: '6', timestamp: '2013-05-16 15:52:47', Thickness: '4.8', status: "' '", subtrate: 'F' },
                { set_no: '1', index: '7', timestamp: '2013-05-16 15:52:47', Thickness: '5.3', status: "' '", subtrate: 'F' },
                { set_no: '1', index: '8', timestamp: '2013-05-16 15:52:47', Thickness: '4.9', status: "' '", subtrate: 'F' }
            ]
        };

        this.uploadedData = sampleData;
        this.displayData();
        
        // 자동으로 데이터 적용
        setTimeout(() => {
            document.getElementById('use-thickness-data').checked = true;
            this.applyThicknessData();
        }, 500);
        
        console.log('샘플 데이터 생성 완료:', this.uploadedData);
    }
}

// 앱 초기화
document.addEventListener('DOMContentLoaded', () => {
    const app = new PolygonDrawer();
    
    // 초기 그리드 그리기
    app.clearCanvas();
    
    console.log('2N각형 그리기 앱이 준비되었습니다!');
});
