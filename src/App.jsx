import React, { useState, useEffect, useRef } from 'react';
import { 
  User, LogOut, Clock, FolderOpen, ChevronRight, Search, Plus, Component, Menu, Bell, 
  Settings, HelpCircle, ArrowLeft, Mail, Phone, Shield, Monitor, FileText, MessageSquare, 
  Lock, CheckCircle, Info, AlertCircle, X, UserPlus, BookOpen, Filter, MoreHorizontal, 
  Download, File, Video, Ruler, Thermometer, Layers, Activity, Zap, Droplets, Wind, 
  Save, PlayCircle, RotateCcw, Maximize, Cpu, Box, Grid
} from 'lucide-react';

// --- 1. 工具函数：动态加载 Three.js ---
const loadThreeJS = () => {
  return new Promise((resolve, reject) => {
    if (window.THREE) {
      resolve(window.THREE);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
    script.onload = () => resolve(window.THREE);
    script.onerror = reject;
    document.head.appendChild(script);
  });
};

// --- 2. 3D 模型组件 ---
const ModelViewer = ({ type, params, activeComponent }) => {
  const containerRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const sceneRef = useRef(null);
  const rendererRef = useRef(null);
  const cameraRef = useRef(null);
  const animationRef = useRef(null);

  // 监听组件筛选，调整透明度
  useEffect(() => {
    if (!sceneRef.current || !window.THREE) return;
    const group = sceneRef.current.children.find(c => c.name === 'structureGroup');
    if (group) {
      group.traverse((child) => {
        if (child.isMesh) {
          const isActive = activeComponent === 'all' || child.userData.componentType === activeComponent || child.userData.componentType === 'env';
          if (isActive) {
            child.material.opacity = child.userData.originalOpacity || 1.0;
            child.material.transparent = child.userData.originalTransparent || false;
            if (child.userData.originalColor) child.material.color.setHex(child.userData.originalColor);
          } else {
            child.material.opacity = 0.1;
            child.material.transparent = true;
            child.material.color.setHex(0xe2e8f0);
          }
        }
      });
    }
  }, [activeComponent]);

  useEffect(() => {
    let isDragging = false;
    let previousMousePosition = { x: 0, y: 0 };
    let theta = 0;
    let phi = 60 * (Math.PI / 180); 
    let radius = type === 'metro' ? 100 : 80;

    const init = async () => {
      const THREE = await loadThreeJS();
      setLoading(false);
      if (!containerRef.current) return;

      const width = containerRef.current.clientWidth;
      const height = containerRef.current.clientHeight;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#f8fafc'); 
      scene.fog = new THREE.Fog('#f8fafc', 50, 200);
      sceneRef.current = scene;

      const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
      cameraRef.current = camera;
      updateCameraPosition();

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = true;
      rendererRef.current = renderer;
      containerRef.current.innerHTML = '';
      containerRef.current.appendChild(renderer.domElement);

      const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
      scene.add(ambientLight);
      const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
      dirLight.position.set(50, 100, 50);
      dirLight.castShadow = true;
      scene.add(dirLight);

      const gridHelper = new THREE.GridHelper(200, 50, 0xcbd5e1, 0xe2e8f0);
      scene.add(gridHelper);

      generateModel(THREE, scene, type, params);

      const canvas = renderer.domElement;
      canvas.addEventListener('mousedown', (e) => {
        isDragging = true;
        previousMousePosition = { x: e.offsetX, y: e.offsetY };
      });
      canvas.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        const deltaMove = { x: e.offsetX - previousMousePosition.x, y: e.offsetY - previousMousePosition.y };
        theta -= deltaMove.x * 0.01;
        phi -= deltaMove.y * 0.01;
        phi = Math.max(0.1, Math.min(Math.PI / 2 - 0.1, phi));
        updateCameraPosition();
        previousMousePosition = { x: e.offsetX, y: e.offsetY };
      });
      window.addEventListener('mouseup', () => isDragging = false);

      function updateCameraPosition() {
        camera.position.x = radius * Math.sin(theta) * Math.cos(phi);
        camera.position.y = radius * Math.sin(phi);
        camera.position.z = radius * Math.cos(theta) * Math.cos(phi);
        camera.lookAt(0, 0, 0);
      }

      const animate = () => {
        animationRef.current = requestAnimationFrame(animate);
        if (!isDragging) { theta += 0.002; updateCameraPosition(); }
        renderer.render(scene, camera);
      };
      animate();
    };
    init();
    return () => { cancelAnimationFrame(animationRef.current); if (rendererRef.current) rendererRef.current.dispose(); };
  }, [type, params]);

  const generateModel = (THREE, scene, type, params) => {
    const mats = {
        pile: new THREE.MeshPhongMaterial({ color: 0x3b82f6 }),
        activePile: new THREE.MeshPhongMaterial({ color: 0xef4444 }), 
        concrete: new THREE.MeshPhongMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.8 }),
        wall: new THREE.MeshPhongMaterial({ color: 0x64748b }), 
        activeWall: new THREE.MeshPhongMaterial({ color: 0xef4444 }), 
        water: new THREE.MeshPhongMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.3, side: THREE.DoubleSide })
    };

    const group = new THREE.Group();
    group.name = 'structureGroup';

    const setupMesh = (mesh, type) => {
        mesh.userData.componentType = type;
        mesh.userData.originalColor = mesh.material.color.getHex();
        mesh.userData.originalOpacity = mesh.material.opacity;
        mesh.userData.originalTransparent = mesh.material.transparent;
        mesh.castShadow = true;
        group.add(mesh);
    };

    if (type === 'residential') {
      const countX = parseInt(params.countX) || 4;
      const countY = parseInt(params.countY) || 4;
      const spacing = parseFloat(params.spacing) || 3.0;
      const length = parseFloat(params.length) || 15.0;
      const diam = (parseFloat(params.diameter) || 600) / 1000;

      const pileGeo = new THREE.CylinderGeometry(diam/2, diam/2, length, 16);
      const offsetX = (countX - 1) * spacing / 2;
      const offsetZ = (countY - 1) * spacing / 2;

      for(let i=0; i<countX; i++) {
        for(let j=0; j<countY; j++) {
          const isEnergy = (i+j) % 2 === 0;
          const pile = new THREE.Mesh(pileGeo, isEnergy ? mats.activePile.clone() : mats.pile.clone());
          pile.position.set(i*spacing - offsetX, -length/2, j*spacing - offsetZ);
          setupMesh(pile, 'pile');
        }
      }
      const slabWidth = countX * spacing + 1;
      const slabDepth = countY * spacing + 1;
      const slabHeight = parseFloat(params.capThickness) || 1.5;
      const slabGeo = new THREE.BoxGeometry(slabWidth, slabHeight, slabDepth);
      const slab = new THREE.Mesh(slabGeo, mats.concrete.clone());
      slab.position.y = slabHeight/2;
      setupMesh(slab, 'raft');

    } else if (type === 'metro') {
      const solution = params.solutionType || 'wall'; 
      const length = parseFloat(params.length) || 60;
      const width = parseFloat(params.width) || 20;
      const depth = parseFloat(params.depth) || 18;
      
      const stationGeo = new THREE.BoxGeometry(width, depth, length);
      const station = new THREE.Mesh(stationGeo, new THREE.MeshPhongMaterial({ color: 0x64748b, transparent: true, opacity: 0.15 }));
      station.position.y = -depth/2;
      setupMesh(station, 'station');

      const wallThickness = 0.8;
      const wallGeo = new THREE.BoxGeometry(wallThickness, depth + 5, length);
      const wallMat = solution === 'wall' ? mats.activeWall.clone() : mats.wall.clone();
      
      const leftWall = new THREE.Mesh(wallGeo, wallMat);
      leftWall.position.set(-width/2 - wallThickness/2, -depth/2 - 2.5, 0);
      setupMesh(leftWall, 'wall');

      const rightWall = new THREE.Mesh(wallGeo, wallMat);
      rightWall.position.set(width/2 + wallThickness/2, -depth/2 - 2.5, 0);
      setupMesh(rightWall, 'wall');

      const strutGeo = new THREE.CylinderGeometry(0.4, 0.4, width, 8);
      strutGeo.rotateZ(Math.PI / 2);
      for(let k=0; k<3; k++) {
         const strut = new THREE.Mesh(strutGeo, new THREE.MeshStandardMaterial({color: 0xf59e0b}));
         strut.position.set(0, -depth * (k+1)/4, 0);
         setupMesh(strut, 'station');
      }

      if (solution === 'pile') {
         const pileCountX = 3; 
         const pileCountZ = Math.floor(length / 6);
         const pileGeo = new THREE.CylinderGeometry(0.5, 0.5, 15, 12);
         for(let i=0; i<pileCountX; i++) {
            for(let j=0; j<pileCountZ; j++) {
               const p = new THREE.Mesh(pileGeo, mats.activePile.clone());
               const px = (i - (pileCountX-1)/2) * (width/3);
               const pz = (j - (pileCountZ-1)/2) * 6;
               p.position.set(px, -depth - 7.5, pz); 
               setupMesh(p, 'pile');
            }
         }
      }

    } else if (type === 'bridge') {
      const pierHeight = parseFloat(params.pierHeight) || 15;
      const pileCount = parseInt(params.pileCount) || 9;
      const pileLength = parseFloat(params.pileLength) || 20;
      const capLength = parseFloat(params.capLength) || 10;
      const capWidth = parseFloat(params.capWidth) || 8;
      
      const solution = params.solutionType || 'pile';

      // 1. 桥墩 (Pier)
      const pierGeo = new THREE.BoxGeometry(3, pierHeight, 3);
      const pierMat = solution === 'pier' ? mats.activeWall.clone() : mats.concrete.clone(); 
      const pier = new THREE.Mesh(pierGeo, pierMat);
      pier.position.y = pierHeight/2;
      setupMesh(pier, 'pier');

      // 2. 承台 (Cap)
      const capGeo = new THREE.BoxGeometry(capLength, 2, capWidth);
      const cap = new THREE.Mesh(capGeo, mats.concrete.clone());
      cap.position.y = -1;
      setupMesh(cap, 'pier');

      // 3. 桩基 (Pile)
      const gridSize = Math.ceil(Math.sqrt(pileCount));
      const spacing = 2.5;
      const offset = (gridSize - 1) * spacing / 2;
      const pGeo = new THREE.CylinderGeometry(0.5, 0.5, pileLength, 12);
      
      const pileMat = solution === 'pile' ? mats.activePile.clone() : mats.pile.clone();

      let created = 0;
      for(let r=0; r<gridSize; r++) {
        for(let c=0; c<gridSize; c++) {
          if (created >= pileCount) break;
          const p = new THREE.Mesh(pGeo, pileMat);
          p.position.set(r*spacing - offset, -2 - pileLength/2, c*spacing - offset);
          setupMesh(p, 'pile');
          created++;
        }
      }
      
      const waterGeo = new THREE.PlaneGeometry(60, 60);
      const water = new THREE.Mesh(waterGeo, mats.water);
      water.rotation.x = -Math.PI / 2;
      water.position.y = 2;
      water.userData.componentType = 'env'; 
      water.userData.originalOpacity = 0.3;
      water.userData.originalTransparent = true;
      group.add(water);
    }
    scene.add(group);
  };

  return (
    <div className="w-full h-full relative bg-slate-50 rounded-2xl overflow-hidden shadow-inner border border-slate-200">
      <div ref={containerRef} className="w-full h-full cursor-move" />
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-50 z-10">
          <div className="flex flex-col items-center gap-3">
             <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
             <p className="text-slate-500 text-sm font-medium">Loading 3D Engine...</p>
          </div>
        </div>
      )}
      <div className="absolute bottom-4 left-4 bg-white/80 backdrop-blur-sm p-3 rounded-lg border border-slate-200 shadow-sm pointer-events-none">
         <div className="text-xs text-slate-500 flex items-center gap-2">
            <RotateCcw size={12} /> <span>拖拽旋转视角</span>
         </div>
         <div className="text-xs text-slate-500 flex items-center gap-2 mt-1">
            <Maximize size={12} /> <span>Mode: {activeComponent === 'all' ? 'Overall' : activeComponent.toUpperCase()}</span>
         </div>
      </div>
    </div>
  );
};

// --- 3. 图标组件 ---
const ResidentialSceneIcon = () => (
  <svg viewBox="0 0 400 300" className="w-full h-full drop-shadow-xl transition-transform duration-500 hover:scale-105">
    <defs>
      <linearGradient id="grassGrad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#86efac" />
        <stop offset="100%" stopColor="#4ade80" />
      </linearGradient>
      <linearGradient id="wallGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#f8fafc" />
        <stop offset="100%" stopColor="#e2e8f0" />
      </linearGradient>
      <linearGradient id="roofGrad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#60a5fa" />
        <stop offset="100%" stopColor="#3b82f6" />
      </linearGradient>
    </defs>
    <g transform="translate(200, 150)">
      <path d="M0 120 L-160 40 L0 -40 L160 40 Z" fill="url(#grassGrad)" stroke="#22c55e" strokeWidth="1" />
      <path d="M-160 40 L0 120 L0 140 L-160 60 Z" fill="#22c55e" />
      <path d="M0 120 L160 40 L160 60 L0 140 Z" fill="#16a34a" />
      <path d="M-50 40 L-50 -40 L20 -10 L20 70 Z" fill="#e2e8f0" />
      <path d="M20 70 L20 -10 L80 -40 L80 40 Z" fill="#cbd5e1" />
      <path d="M-50 -40 L20 -80 L80 -40 L20 -10 Z" fill="url(#roofGrad)" />
      <path d="M-50 -40 L-20 -90 L20 -80 Z" fill="#2563eb" />
      <rect x="-30" y="0" width="20" height="30" transform="skewY(-26)" fill="#38bdf8" stroke="#fff" strokeWidth="2"/>
      <rect x="40" y="-10" width="20" height="30" transform="skewY(26)" fill="#38bdf8" stroke="#fff" strokeWidth="2"/>
      <ellipse cx="-100" cy="20" rx="15" ry="8" fill="#15803d" opacity="0.2" />
      <path d="M-100 20 L-100 0" stroke="#78350f" strokeWidth="4" />
      <circle cx="-100" cy="-10" r="20" fill="#22c55e" />
      <circle cx="-100" cy="-10" r="15" fill="#4ade80" transform="translate(-5, -5)" />
      <path d="M100 0 L100 -20" stroke="#78350f" strokeWidth="4" />
      <circle cx="100" cy="-30" r="18" fill="#22c55e" />
      <path d="M20 70 L0 80 L-40 60" fill="none" stroke="#fcd34d" strokeWidth="6" strokeLinecap="round" strokeDasharray="10 5" opacity="0.6"/>
    </g>
  </svg>
);

const MetroSceneIcon = () => (
  <svg viewBox="0 0 400 300" className="w-full h-full drop-shadow-xl transition-transform duration-500 hover:scale-105">
    <defs>
      <linearGradient id="cutawayGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#64748b" />
        <stop offset="100%" stopColor="#475569" />
      </linearGradient>
    </defs>
    <g transform="translate(200, 140)">
      <path d="M0 60 L-150 0 L0 -60 L150 0 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1"/>
      <path d="M-150 0 L0 60 L0 160 L-150 100 Z" fill="url(#cutawayGrad)" />
      <path d="M0 60 L150 0 L150 100 L0 160 Z" fill="#334155" />
      <path d="M-100 90 C-100 50, 0 80, 0 110 C0 140, -100 130, -100 90" fill="#1e293b" opacity="0.8"/>
      <ellipse cx="-40" cy="115" rx="30" ry="20" fill="#0f172a" />
      <path d="M-60 120 L-20 135 L-20 105 L-60 90 Z" fill="#10b981" />
      <path d="M-20 135 L0 125 L0 95 L-20 105 Z" fill="#34d399" />
      <path d="M-60 90 L-20 105 L0 95 L-40 80 Z" fill="#6ee7b7" />
      <path d="M-40 -10 L20 15 L20 -5 L-40 -30 Z" fill="#334155" />
      <path d="M-50 -40 L10 -15 L40 -30 L-20 -55 Z" fill="#3b82f6" opacity="0.3" stroke="#2563eb" />
      <path d="M-50 -40 L-50 -20" stroke="#64748b" strokeWidth="2" />
      <path d="M10 -15 L10 5" stroke="#64748b" strokeWidth="2" />
      <path d="M-120 10 L-80 25" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 5" />
      <path d="M80 -30 L120 -15" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 5" />
    </g>
  </svg>
);

const BridgeSceneIcon = () => (
  <svg viewBox="0 0 400 300" className="w-full h-full drop-shadow-xl transition-transform duration-500 hover:scale-105">
    <defs>
      <linearGradient id="waterGrad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#93c5fd" />
        <stop offset="100%" stopColor="#3b82f6" />
      </linearGradient>
    </defs>
    <g transform="translate(200, 150)">
      <path d="M0 100 L-160 20 L0 -60 L160 20 Z" fill="url(#waterGrad)" opacity="0.8" />
      <path d="M-160 20 L0 100 L0 120 L-160 40 Z" fill="#2563eb" />
      <path d="M0 100 L160 20 L160 40 L0 120 Z" fill="#1d4ed8" />
      <path d="M-80 50 L-60 60" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.5"/>
      <path d="M40 80 L60 90" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.5"/>
      <path d="M-60 50 L-60 -20 L-40 -10 L-40 60 Z" fill="#94a3b8" />
      <path d="M60 -10 L60 -80 L80 -70 L80 0 Z" fill="#64748b" />
      <path d="M-140 20 L140 -90 L160 -80 L-120 30 Z" fill="#cbd5e1" />
      <path d="M-120 30 L160 -80 L160 -75 L-120 35 Z" fill="#64748b" />
      <path d="M-40 60 L-40 -80 L-30 -85 L-30 65 Z" fill="#e2e8f0" />
      <path d="M40 30 L40 -110 L50 -115 L50 35 Z" fill="#e2e8f0" />
      <path d="M-40 -80 Q 0 -40 40 -110" fill="none" stroke="#f59e0b" strokeWidth="2" />
      <line x1="-20" y1="-25" x2="-20" y2="-65" stroke="#fbbf24" strokeWidth="1" />
      <line x1="0" y1="-35" x2="0" y2="-65" stroke="#fbbf24" strokeWidth="1" />
      <line x1="20" y1="-45" x2="20" y2="-80" stroke="#fbbf24" strokeWidth="1" />
    </g>
  </svg>
);

const ConstructionSceneIcon = () => (
  <svg viewBox="0 0 400 300" className="w-full h-full drop-shadow-xl transition-transform duration-500 hover:scale-105">
    <defs>
      <linearGradient id="groundGray" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#f8fafc" />
        <stop offset="100%" stopColor="#cbd5e1" />
      </linearGradient>
    </defs>
    <g transform="translate(200, 150)">
      <path d="M0 100 L-160 20 L0 -60 L160 20 Z" fill="url(#groundGray)" stroke="#cbd5e1" strokeWidth="1" />
      <path d="M-160 20 L0 100 L0 120 L-160 40 Z" fill="#94a3b8" />
      <path d="M0 100 L160 20 L160 40 L0 120 Z" fill="#64748b" />
      <path d="M-80 60 L0 20 L80 60" fill="none" stroke="#94a3b8" strokeWidth="1" strokeDasharray="5 5" opacity="0.5"/>
      <path d="M0 -20 L0 60" fill="none" stroke="#94a3b8" strokeWidth="1" strokeDasharray="5 5" opacity="0.5"/>
      <path d="M-60 40 L-50 45 L-50 -20 L-60 -25 Z" fill="#475569" />
      <path d="M60 -20 L70 -15 L70 50 L60 45 Z" fill="#475569" />
      <g transform="translate(0, -10)">
        <path d="M-70 20 L70 -50 L70 -20 L-70 50 Z" fill="#facc15" />
        <path d="M-50 35 L-30 25 L-30 55 L-50 65 Z" fill="#1e293b" opacity="0.8" />
        <path d="M-10 15 L10 5 L10 35 L-10 45 Z" fill="#1e293b" opacity="0.8" />
        <path d="M30 -5 L50 -15 L50 15 L30 25 Z" fill="#1e293b" opacity="0.8" />
      </g>
      <g transform="translate(40, 30)">
         <path d="M-20 10 L20 10 L0 -40 Z" fill="#f97316" />
         <path d="M-12 -5 L12 -5 L8 -15 L-8 -15 Z" fill="#fff" opacity="0.9" />
         <ellipse cx="0" cy="10" rx="20" ry="8" fill="#c2410c" />
      </g>
      <circle cx="-60" cy="-60" r="12" fill="#3b82f6" opacity="0.1" />
      <g transform="translate(-60, -60)" stroke="#3b82f6" strokeWidth="3" opacity="0.4">
          <line x1="-8" y1="0" x2="8" y2="0" />
          <line x1="0" y1="-8" x2="0" y2="8" />
      </g>
    </g>
  </svg>
);

// --- 4. 模拟数据 ---
const MOCK_PROJECTS = [
  { id: 'P-2024-001', name: '上海静安区高层住宅桩基优化', type: '住宅建筑', lastModified: '2023-10-24 14:30', progress: 75 },
  { id: 'P-2024-002', name: '深圳地铁13号线深基坑支护', type: '地铁车站', lastModified: '2023-10-23 09:15', progress: 90 },
  { id: 'P-2024-003', name: '南京长江大桥复线能量桩测试', type: '桥梁工程', lastModified: '2023-10-20 16:45', progress: 100 },
  { id: 'P-2024-004', name: '杭州西站枢纽地源热泵系统', type: '住宅建筑', lastModified: '2023-10-18 11:20', progress: 45 },
  { id: 'P-2024-005', name: '北京大兴机场配套设施', type: '住宅建筑', lastModified: '2023-10-15 09:30', progress: 85 },
  { id: 'P-2024-006', name: '武汉长江中心地下空间', type: '地铁车站', lastModified: '2023-10-12 14:10', progress: 30 },
];

const MOCK_NOTIFICATIONS = [
  { id: 1, title: '项目 P-2024-001 审核通过', content: '您的住宅桩基优化方案已通过初步技术审核。', time: '10分钟前', type: 'success', read: false },
  { id: 2, title: '系统维护通知', content: 'EnergyPile Cloud 将于今晚 24:00 进行例行升级维护，预计耗时 2 小时。', time: '2小时前', type: 'info', read: false },
  { id: 3, title: '计算任务完成', content: '南京长江大桥复线能量桩热响应计算已完成。', time: '5小时前', type: 'success', read: true },
  { id: 4, title: '授权即将到期', content: '您的企业版授权将于 7 天后到期，请及时续费。', time: '1天前', type: 'warning', read: true },
];

const MOCK_KNOWLEDGE = [
  { id: 1, title: '桩基热响应测试标准规范解读 (GB 50007-2011)', category: '规范标准', type: 'pdf', readCount: 1240 },
  { id: 2, title: '高层建筑能量桩设计指南 V2.0', category: '设计指南', type: 'pdf', readCount: 856 },
  { id: 3, title: '某地铁车站地源热泵系统运行分析报告', category: '案例分析', type: 'doc', readCount: 532 },
  { id: 4, title: 'EnergyPile Cloud 3D 建模功能教程', category: '软件教程', type: 'video', readCount: 2105 },
  { id: 5, title: '深厚软土地区能量桩承载特性研究', category: '学术论文', type: 'pdf', readCount: 340 },
];

// --- 5. 通用 UI 组件 ---
const InputSection = ({ title, icon: Icon, children }) => (
  <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 mb-6">
    <div className="flex items-center gap-2 mb-6 pb-3 border-b border-slate-100">
      <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
        <Icon size={20} />
      </div>
      <h3 className="font-bold text-slate-800 text-lg">{title}</h3>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-6">
      {children}
    </div>
  </div>
);

const InputField = ({ label, unit, placeholder, defaultValue, name, inputRef }) => (
  <div className="space-y-1.5">
    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex justify-between">
       {label}
       {unit && <span className="text-slate-400 font-medium normal-case">({unit})</span>}
    </label>
    <div className="relative">
      <input 
        ref={inputRef}
        name={name}
        type="text" 
        defaultValue={defaultValue}
        placeholder={placeholder}
        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all placeholder:text-slate-300 font-medium" 
      />
    </div>
  </div>
);

const PageHeader = ({ title, subtitle, onBack, onSave, onCalculate, calculateText="开始计算" }) => (
   <div className="flex items-center justify-between mb-8">
      <div>
         <button onClick={onBack} className="flex items-center text-slate-500 hover:text-blue-600 mb-2 transition-colors group text-sm font-medium">
            <ArrowLeft size={16} className="mr-1 group-hover:-translate-x-1 transition-transform" /> 返回工作台
         </button>
         <h2 className="text-3xl font-bold text-slate-800">{title}</h2>
         <p className="text-slate-500 mt-1">{subtitle}</p>
      </div>
      <div className="flex gap-3">
         {onSave && (
            <button onClick={onSave} className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl font-medium hover:bg-slate-50 flex items-center gap-2">
                <Save size={18} /> 保存草稿
            </button>
         )}
         {onCalculate && (
            <button onClick={onCalculate} className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-lg shadow-blue-200 hover:shadow-blue-300 transition-all flex items-center gap-2 active:scale-95">
                <PlayCircle size={18} /> {calculateText}
            </button>
         )}
      </div>
   </div>
);

const StatusBadge = ({ status }) => {
  const styles = {
    '进行中': 'bg-blue-50 text-blue-600 border border-blue-100',
    '审核中': 'bg-amber-50 text-amber-600 border border-amber-100',
    '已完成': 'bg-emerald-50 text-emerald-600 border border-emerald-100',
  };
  return (
    <span className={`px-2.5 py-1 rounded-md text-xs font-semibold ${styles[status] || 'bg-gray-50 text-gray-600'}`}>
      {status}
    </span>
  );
};

const FeatureCard = ({ title, subTitle, CustomIcon, onClick, disabled }) => {
  return (
    <div 
      onClick={disabled ? null : onClick}
      className={`
        group relative bg-white rounded-2xl border border-slate-200 
        shadow-[0_4px_20px_rgba(0,0,0,0.03)] 
        transition-all duration-300 ease-out
        overflow-hidden flex flex-col items-center text-center
        h-[380px] cursor-pointer 
        ${disabled ? 'opacity-70 cursor-not-allowed grayscale' : 'hover:border-blue-400 hover:shadow-[0_25px_50px_-12px_rgba(0,0,0,0.15)] hover:-translate-y-3'}
      `}
    >
      <div className="flex-1 w-full flex items-center justify-center p-8 pb-4">
        <div className={`w-full h-full max-h-[220px] transition-transform duration-500 ease-in-out`}>
          <CustomIcon />
        </div>
      </div>
      <div className="w-full px-6 pb-8 pt-2 z-10 bg-white">
        <h3 className="text-xl font-bold text-slate-800 mb-1 group-hover:text-blue-600 transition-colors">
          {title}
        </h3>
        <p className="text-sm text-slate-400 font-medium uppercase tracking-wide">
          {subTitle}
        </p>
      </div>
    </div>
  );
};

// --- 6. 视图组件 ---

const ProfileView = ({ onBack }) => (
  <div className="max-w-4xl mx-auto animate-fade-in">
    <button onClick={onBack} className="flex items-center text-slate-500 hover:text-blue-600 mb-8 transition-colors group">
      <ArrowLeft size={20} className="mr-2 group-hover:-translate-x-1 transition-transform" /> 返回工作台
    </button>
    <div className="bg-white rounded-3xl shadow-lg border border-slate-100 p-10 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none opacity-60"></div>
      <div className="flex flex-col md:flex-row items-start gap-10 relative z-10">
        <div className="flex flex-col items-center">
          <div className="w-32 h-32 bg-slate-100 rounded-full flex items-center justify-center text-slate-300 text-5xl border-4 border-white shadow-md mb-4">
             <User size={64} />
          </div>
          <button className="text-blue-600 text-sm font-medium hover:underline">更换头像</button>
        </div>
        <div className="flex-1 space-y-8 w-full">
            <div>
              <h2 className="text-3xl font-bold text-slate-800 mb-1">李工程师</h2>
              <p className="text-slate-500">高级结构设计师 · 桩基工程部</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">工号</label>
                    <div className="text-slate-800 font-semibold text-lg border-b border-slate-100 pb-2">EP-2024-888</div>
                </div>
                <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">入职时间</label>
                    <div className="text-slate-800 font-semibold text-lg border-b border-slate-100 pb-2">2019-03-15</div>
                </div>
                <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">联系电话</label>
                    <div className="text-slate-800 font-semibold text-lg border-b border-slate-100 pb-2 flex items-center gap-2">
                      <Phone size={16} className="text-slate-400" /> +86 138 1234 5678
                    </div>
                </div>
                <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">工作邮箱</label>
                    <div className="text-slate-800 font-semibold text-lg border-b border-slate-100 pb-2 flex items-center gap-2">
                       <Mail size={16} className="text-slate-400" /> engineer.li@energypile.com
                    </div>
                </div>
            </div>
            <div className="pt-6">
                <button className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-lg font-medium transition-colors shadow-lg shadow-blue-200">
                  编辑资料
                </button>
            </div>
        </div>
      </div>
    </div>
  </div>
);

const SettingsView = ({ onBack }) => (
  <div className="max-w-3xl mx-auto animate-fade-in">
    <button onClick={onBack} className="flex items-center text-slate-500 hover:text-blue-600 mb-8 transition-colors group">
      <ArrowLeft size={20} className="mr-2 group-hover:-translate-x-1 transition-transform" /> 返回工作台
    </button>
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-slate-800">账户设置</h2>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
         <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
            <Shield size={18} className="text-blue-600" />
            <h3 className="font-bold text-slate-700">安全与登录</h3>
         </div>
         <div className="divide-y divide-slate-100">
            <div className="px-6 py-4 flex items-center justify-between hover:bg-slate-50 transition-colors">
               <div>
                 <div className="font-medium text-slate-800">修改密码</div>
                 <div className="text-sm text-slate-500">定期修改密码可以保护账户安全</div>
               </div>
               <button className="text-blue-600 text-sm font-medium hover:underline">修改</button>
            </div>
            <div className="px-6 py-4 flex items-center justify-between hover:bg-slate-50 transition-colors">
               <div>
                 <div className="font-medium text-slate-800">二步验证</div>
                 <div className="text-sm text-slate-500">为您的账户添加一层额外保护</div>
               </div>
               <div className="relative inline-block w-10 mr-2 align-middle select-none transition duration-200 ease-in">
                  <input type="checkbox" name="toggle" id="toggle" className="toggle-checkbox absolute block w-5 h-5 rounded-full bg-white border-4 appearance-none cursor-pointer border-slate-300"/>
                  <label htmlFor="toggle" className="toggle-label block overflow-hidden h-5 rounded-full bg-slate-300 cursor-pointer"></label>
               </div>
            </div>
         </div>
      </div>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
         <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
            <Monitor size={18} className="text-blue-600" />
            <h3 className="font-bold text-slate-700">偏好设置</h3>
         </div>
         <div className="divide-y divide-slate-100">
            <div className="px-6 py-4 flex items-center justify-between hover:bg-slate-50 transition-colors">
               <div>
                 <div className="font-medium text-slate-800">语言</div>
                 <div className="text-sm text-slate-500">系统显示语言</div>
               </div>
               <span className="text-slate-500 text-sm flex items-center gap-2 cursor-pointer hover:text-blue-600">简体中文 <ChevronRight size={14}/></span>
            </div>
            <div className="px-6 py-4 flex items-center justify-between hover:bg-slate-50 transition-colors">
               <div>
                 <div className="font-medium text-slate-800">消息通知</div>
                 <div className="text-sm text-slate-500">接收项目更新与系统通知</div>
               </div>
               <div className="relative inline-block w-10 mr-2 align-middle select-none transition duration-200 ease-in">
                  <input type="checkbox" defaultChecked className="toggle-checkbox absolute block w-5 h-5 rounded-full bg-white border-4 appearance-none cursor-pointer border-blue-600 right-0"/>
                  <label className="toggle-label block overflow-hidden h-5 rounded-full bg-blue-600 cursor-pointer"></label>
               </div>
            </div>
         </div>
      </div>
    </div>
  </div>
);

const HelpView = ({ onBack }) => (
  <div className="max-w-5xl mx-auto animate-fade-in">
    <button onClick={onBack} className="flex items-center text-slate-500 hover:text-blue-600 mb-8 transition-colors group">
      <ArrowLeft size={20} className="mr-2 group-hover:-translate-x-1 transition-transform" /> 返回工作台
    </button>
    <div className="text-center mb-12">
       <h2 className="text-3xl font-bold text-slate-800 mb-3">帮助中心</h2>
       <p className="text-slate-500">遇到问题？这里有您需要的解决方案。</p>
       <div className="mt-6 max-w-lg mx-auto relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
          <input type="text" placeholder="搜索问题关键字，如'桩基计算'..." className="w-full pl-12 pr-4 py-3 rounded-full border border-slate-200 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent" />
       </div>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
       <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow text-center">
          <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center mx-auto mb-4">
             <FileText size={24} />
          </div>
          <h3 className="font-bold text-slate-800 mb-2">使用手册</h3>
          <p className="text-sm text-slate-500 mb-4">详细的功能说明与操作指南</p>
          <button className="text-blue-600 text-sm font-medium hover:underline">查看文档</button>
       </div>
       <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow text-center">
          <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center mx-auto mb-4">
             <MessageSquare size={24} />
          </div>
          <h3 className="font-bold text-slate-800 mb-2">常见问题</h3>
          <p className="text-sm text-slate-500 mb-4">最常遇到的问题及其解答</p>
          <button className="text-emerald-600 text-sm font-medium hover:underline">浏览 FAQ</button>
       </div>
       <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow text-center">
          <div className="w-12 h-12 bg-violet-50 text-violet-600 rounded-xl flex items-center justify-center mx-auto mb-4">
             <Phone size={24} />
          </div>
          <h3 className="font-bold text-slate-800 mb-2">联系支持</h3>
          <p className="text-sm text-slate-500 mb-4">专业工程师为您提供技术支持</p>
          <button className="text-violet-600 text-sm font-medium hover:underline">联系我们</button>
       </div>
    </div>
    <div className="bg-slate-50 rounded-2xl p-8 border border-slate-100">
       <h3 className="font-bold text-slate-800 mb-4">热门问题</h3>
       <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {['如何导出计算报告？', '桩基热响应测试数据格式要求', '如何添加新的项目成员？', '软件支持哪些类型的能量桩？'].map((q, i) => (
             <div key={i} className="bg-white p-4 rounded-xl border border-slate-200 flex justify-between items-center cursor-pointer hover:border-blue-400 transition-colors">
                <span className="text-slate-700 text-sm">{q}</span>
                <ChevronRight size={16} className="text-slate-400" />
             </div>
          ))}
       </div>
    </div>
  </div>
);

const ProjectsView = () => {
  // 移除了filter state，因为我们移除了状态列
  
  return (
    <div className="max-w-7xl mx-auto animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h2 className="text-3xl font-bold text-slate-800">项目管理</h2>
          <p className="text-slate-500 mt-1">管理与监控所有工程项目进度</p>
        </div>
        <button className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-blue-200 transition-all active:scale-95">
          <Plus size={20} /> 新建项目
        </button>
      </div>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row justify-between items-center gap-4 bg-slate-50/50">
           <div className="flex gap-3 w-full">
             <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input type="text" placeholder="搜索项目..." className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
             </div>
             <button className="p-2 border border-slate-200 rounded-lg bg-white text-slate-500 hover:bg-slate-50">
               <Filter size={18} />
             </button>
           </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500">
              <tr>
                <th className="px-6 py-4">项目名称 / ID</th>
                <th className="px-6 py-4">类型</th>
                <th className="px-6 py-4">最后更新</th>
                <th className="px-6 py-4 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {MOCK_PROJECTS.map((project) => (
                <tr key={project.id} className="hover:bg-blue-50/30 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="font-bold text-slate-800 text-base">{project.name}</div>
                    <div className="text-xs text-slate-400 mt-1 font-mono">{project.id}</div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2 text-slate-600 bg-slate-100 px-2 py-1 rounded w-fit text-xs font-medium">
                       <span className={`w-1.5 h-1.5 rounded-full ${project.type.includes('住宅') ? 'bg-green-500' : project.type.includes('地铁') ? 'bg-slate-600' : 'bg-blue-500'}`}></span>
                      {project.type}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-slate-500">{project.lastModified}</td>
                  <td className="px-6 py-4 text-right">
                    <button className="p-2 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-blue-600 transition-all">
                      <MoreHorizontal size={18} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="p-4 border-t border-slate-100 flex justify-between items-center bg-slate-50/30 text-sm text-slate-500">
           <span>显示 {MOCK_PROJECTS.length} 个项目</span>
           <div className="flex gap-2">
              <button className="px-3 py-1 border border-slate-200 rounded bg-white hover:bg-slate-50 disabled:opacity-50" disabled>上一页</button>
              <button className="px-3 py-1 border border-slate-200 rounded bg-white hover:bg-slate-50">下一页</button>
           </div>
        </div>
      </div>
    </div>
  );
};

const KnowledgeView = () => {
  return (
    <div className="max-w-7xl mx-auto animate-fade-in">
       <div className="text-center mb-12 bg-gradient-to-r from-blue-600 to-indigo-700 rounded-3xl p-10 text-white shadow-xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white opacity-10 rounded-full blur-3xl -mr-10 -mt-10"></div>
          <div className="absolute bottom-0 left-0 w-48 h-48 bg-white opacity-10 rounded-full blur-3xl -ml-10 -mb-10"></div>
          <h2 className="text-4xl font-bold mb-4 relative z-10">知识库中心</h2>
          <p className="text-blue-100 mb-8 max-w-2xl mx-auto relative z-10">查阅最新的设计规范、技术文档与操作教程，助力高效设计</p>
          <div className="max-w-xl mx-auto relative z-10">
             <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                <input type="text" placeholder="搜索文档、规范或教程..." className="w-full pl-12 pr-4 py-4 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none shadow-lg border-0" />
             </div>
             <div className="flex gap-4 justify-center mt-4 text-sm text-blue-200">
                <span>热门搜索:</span>
                <span className="cursor-pointer hover:text-white underline decoration-blue-400/50">GB 50007</span>
                <span className="cursor-pointer hover:text-white underline decoration-blue-400/50">热响应测试</span>
                <span className="cursor-pointer hover:text-white underline decoration-blue-400/50">3D建模</span>
             </div>
          </div>
       </div>
       <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-12">
          {['规范标准', '设计指南', '案例分析', '软件教程'].map((cat, i) => (
            <div key={i} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:border-blue-400 transition-all cursor-pointer group">
               <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 transition-colors ${
                 i === 0 ? 'bg-blue-100 text-blue-600 group-hover:bg-blue-600 group-hover:text-white' : 
                 i === 1 ? 'bg-emerald-100 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white' :
                 i === 2 ? 'bg-amber-100 text-amber-600 group-hover:bg-amber-600 group-hover:text-white' :
                 'bg-violet-100 text-violet-600 group-hover:bg-violet-600 group-hover:text-white'
               }`}>
                  <FolderOpen size={24} />
               </div>
               <h3 className="font-bold text-slate-800 text-lg mb-1">{cat}</h3>
               <p className="text-sm text-slate-400">120+ 篇文档</p>
            </div>
          ))}
       </div>
       <div>
          <h3 className="text-xl font-bold text-slate-800 mb-6 flex items-center gap-2">
             <BookOpen size={24} className="text-blue-600"/> 推荐文档
          </h3>
          <div className="grid grid-cols-1 gap-4">
             {MOCK_KNOWLEDGE.map((doc) => (
                <div key={doc.id} className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow flex items-center justify-between group">
                   <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                         doc.type === 'pdf' ? 'bg-red-50 text-red-500' :
                         doc.type === 'doc' ? 'bg-blue-50 text-blue-500' :
                         'bg-violet-50 text-violet-500'
                      }`}>
                         {doc.type === 'pdf' && <FileText size={20} />}
                         {doc.type === 'doc' && <File size={20} />}
                         {doc.type === 'video' && <Video size={20} />}
                      </div>
                      <div>
                         <h4 className="font-bold text-slate-800 group-hover:text-blue-600 transition-colors">{doc.title}</h4>
                         <div className="flex items-center gap-3 text-xs text-slate-400 mt-1">
                            <span className="bg-slate-100 px-2 py-0.5 rounded text-slate-500">{doc.category}</span>
                            <span>{doc.readCount} 次阅读</span>
                         </div>
                      </div>
                   </div>
                   <button className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                      <Download size={20} />
                   </button>
                </div>
             ))}
          </div>
       </div>
    </div>
  );
}

const ResidentialInputView = ({ onBack, onCalculate }) => {
  const [step, setStep] = useState(1);
  const [calculatedLoad, setCalculatedLoad] = useState(null);
  const [solutionType, setSolutionType] = useState('pile'); 
  const [vizParams, setVizParams] = useState({}); 
  const params = useRef({});
  const register = (name) => (el) => params.current[name] = el;

  const handleCalcLoad = () => {
    setCalculatedLoad({ heating: 450, cooling: 520 });
    const currentParams = {};
    for (let key in params.current) {
        if(params.current[key]) currentParams[key] = params.current[key].value;
    }
    setVizParams(currentParams);
    setStep(2);
  };

  const handleSimulate = () => {
    const data = {};
    for (let key in params.current) { if(params.current[key]) data[key] = params.current[key].value; }
    data.solutionType = solutionType;
    onCalculate('residential', data);
  };

  return (
    <div className="max-w-5xl mx-auto animate-fade-in pb-10">
      <PageHeader 
        title="住宅建筑能量桩设计" 
        subtitle={step === 1 ? "阶段一：输入建筑参数计算热负荷" : "阶段二：选择方案与详细设计"} 
        onBack={step === 1 ? onBack : () => setStep(1)} 
        onCalculate={step === 1 ? handleCalcLoad : handleSimulate}
        calculateText={step === 1 ? "计算冷热负荷" : "开始仿真计算"}
      />
      {step === 1 && (
        <div className="animate-fade-in-right">
           <InputSection title="建筑几何参数" icon={Component}>
              <InputField label="建筑面积" unit="m²" placeholder="e.g. 5000" defaultValue="5000" inputRef={register('area')} />
              <InputField label="建筑层数" unit="层" placeholder="e.g. 12" defaultValue="12" inputRef={register('floors')} />
              <InputField label="层高" unit="m" placeholder="e.g. 3.0" defaultValue="3.0" inputRef={register('floorHeight')} />
              <InputField label="窗墙比" unit="%" placeholder="e.g. 0.4" defaultValue="0.4" inputRef={register('wwr')} />
           </InputSection>
           <InputSection title="环境与运行策略" icon={Thermometer}>
              <InputField label="所在城市" placeholder="e.g. 上海" defaultValue="上海" inputRef={register('city')} />
              <InputField label="夏季室内设计温度" unit="°C" defaultValue="26" inputRef={register('tempSummer')} />
              <InputField label="冬季室内设计温度" unit="°C" defaultValue="20" inputRef={register('tempWinter')} />
           </InputSection>
        </div>
      )}
      {step === 2 && (
        <div className="animate-fade-in-right space-y-6">
           <div className="h-80 mb-6 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden relative group">
              <div className="absolute top-4 left-4 z-10 bg-white/90 backdrop-blur px-3 py-1 rounded-lg text-xs font-bold text-slate-600 border border-slate-200 shadow-sm flex items-center gap-2">
                 <Box size={14} className="text-blue-500"/> 初步几何模型
              </div>
              <div className="w-full h-full bg-slate-50/50">
                 <ModelViewer type="residential" params={vizParams} activeComponent="all" />
              </div>
           </div>

           <div className="bg-gradient-to-r from-slate-800 to-slate-900 rounded-2xl p-6 text-white shadow-lg flex justify-between items-center">
              <div>
                 <h3 className="text-lg font-bold mb-1 flex items-center gap-2"><Activity size={20}/> 计算热负荷需求</h3>
                 <p className="text-slate-400 text-sm">基于建筑几何与环境参数估算</p>
              </div>
              <div className="flex gap-8 text-right">
                 <div>
                    <div className="text-xs text-slate-400 uppercase">夏季冷负荷</div>
                    <div className="text-2xl font-bold text-blue-400">{calculatedLoad.cooling} <span className="text-sm">kW</span></div>
                 </div>
                 <div>
                    <div className="text-xs text-slate-400 uppercase">冬季热负荷</div>
                    <div className="text-2xl font-bold text-orange-400">{calculatedLoad.heating} <span className="text-sm">kW</span></div>
                 </div>
              </div>
           </div>
           <div className="grid grid-cols-2 gap-6">
              <div 
                onClick={() => setSolutionType('pile')}
                className={`p-5 rounded-2xl border-2 cursor-pointer transition-all ${solutionType === 'pile' ? 'border-blue-500 bg-blue-50' : 'border-slate-100 bg-white hover:border-slate-200'}`}
              >
                 <div className="flex justify-between items-start mb-3">
                    <div className="p-2 bg-blue-100 text-blue-600 rounded-lg"><Layers size={24}/></div>
                    {solutionType === 'pile' && <CheckCircle className="text-blue-500" size={24}/>}
                 </div>
                 <h4 className="font-bold text-slate-800 text-lg">能量桩基础</h4>
                 <p className="text-sm text-slate-500 mt-1">利用建筑桩基埋管换热，适合高层建筑。</p>
              </div>
              <div className="p-5 rounded-2xl border-2 border-slate-100 bg-slate-50 opacity-60 cursor-not-allowed">
                 <div className="flex justify-between items-start mb-3">
                    <div className="p-2 bg-slate-200 text-slate-500 rounded-lg"><Box size={24}/></div>
                 </div>
                 <h4 className="font-bold text-slate-800 text-lg">能源地连墙 (不可用)</h4>
                 <p className="text-sm text-slate-500 mt-1">住宅项目通常不采用地连墙作为主要换热结构。</p>
              </div>
           </div>
           <InputSection title="桩基物理参数" icon={Ruler}>
              <InputField label="桩径" unit="mm" placeholder="e.g. 600" defaultValue="600" inputRef={register('diameter')} />
              <InputField label="有效桩长" unit="m" placeholder="e.g. 25.0" defaultValue="15" inputRef={register('length')} />
              <InputField label="桩间距" unit="m" placeholder="e.g. 3.0" defaultValue="3.0" inputRef={register('spacing')} />
              <InputField label="桩群排列 (X方向)" unit="根" placeholder="e.g. 10" defaultValue="4" inputRef={register('countX')} />
              <InputField label="桩群排列 (Y方向)" unit="根" placeholder="e.g. 10" defaultValue="4" inputRef={register('countY')} />
           </InputSection>
           <InputSection title="循环液与管道" icon={Droplets}>
              <InputField label="换热管类型" placeholder="Single / Double U" defaultValue="Double U" inputRef={register('pipeType')} />
              <InputField label="管径 (外径)" unit="mm" defaultValue="32" inputRef={register('pipeDiameter')} />
           </InputSection>
        </div>
      )}
    </div>
  );
};

const MetroInputView = ({ onBack, onCalculate }) => {
  const [step, setStep] = useState(1);
  const [calculatedLoad, setCalculatedLoad] = useState(null);
  const [solutionType, setSolutionType] = useState('wall'); 
  const [vizParams, setVizParams] = useState({}); 
  const params = useRef({});
  const register = (name) => (el) => params.current[name] = el;

  const handleCalcLoad = () => {
    setCalculatedLoad({ heating: 850, cooling: 1200 }); 
    
    // 收集当前输入参数用于可视化
    const currentParams = {};
    for (let key in params.current) {
        if(params.current[key]) currentParams[key] = params.current[key].value;
    }
    setVizParams(currentParams);

    setStep(2);
  };

  const handleSimulate = () => {
    const data = {};
    for (let key in params.current) { if(params.current[key]) data[key] = params.current[key].value; }
    data.solutionType = solutionType;
    onCalculate('metro', data);
  };

  return (
  <div className="max-w-5xl mx-auto animate-fade-in pb-10">
    <PageHeader 
        title="地铁车站能量结构设计" 
        subtitle={step === 1 ? "阶段一：输入车站结构尺寸计算热负荷" : "阶段二：选择能源结构方案与详细设计"} 
        onBack={step === 1 ? onBack : () => setStep(1)} 
        onCalculate={step === 1 ? handleCalcLoad : handleSimulate}
        calculateText={step === 1 ? "计算冷热负荷" : "开始仿真计算"}
    />
    {step === 1 && (
       <div className="animate-fade-in-right">
          <InputSection title="车站结构尺寸" icon={Component}>
             <InputField label="车站总长度" unit="m" placeholder="e.g. 200.0" defaultValue="200" inputRef={register('length')} />
             <InputField label="标准段宽度" unit="m" placeholder="e.g. 20.0" defaultValue="20" inputRef={register('width')} />
             <InputField label="基坑开挖深度" unit="m" placeholder="e.g. 18.0" defaultValue="18" inputRef={register('depth')} />
             <InputField label="顶板覆土厚度" unit="m" placeholder="e.g. 3.0" defaultValue="3" inputRef={register('coverDepth')} />
          </InputSection>
          <InputSection title="环境边界条件" icon={Thermometer}>
             <InputField label="地表年平均温度" unit="°C" defaultValue="18.5" inputRef={register('soilTemp')} />
             <InputField label="站内设计温度 (夏)" unit="°C" defaultValue="26.0" inputRef={register('stationTempSummer')} />
             <InputField label="站内设计温度 (冬)" unit="°C" defaultValue="14.0" inputRef={register('stationTempWinter')} />
          </InputSection>
       </div>
    )}
    {step === 2 && (
       <div className="animate-fade-in-right space-y-6">
          <div className="h-80 mb-6 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden relative group">
              <div className="absolute top-4 left-4 z-10 bg-white/90 backdrop-blur px-3 py-1 rounded-lg text-xs font-bold text-slate-600 border border-slate-200 shadow-sm flex items-center gap-2">
                 <Box size={14} className="text-emerald-500"/> 车站结构初步模型
              </div>
              <div className="w-full h-full bg-slate-50/50">
                 <ModelViewer type="metro" params={vizParams} activeComponent="all" />
              </div>
           </div>

          <div className="bg-gradient-to-r from-emerald-800 to-teal-900 rounded-2xl p-6 text-white shadow-lg flex justify-between items-center">
              <div>
                 <h3 className="text-lg font-bold mb-1 flex items-center gap-2"><Activity size={20}/> 车站热负荷需求</h3>
                 <p className="text-teal-200 text-sm">基于车站体积与客流热散发估算</p>
              </div>
              <div className="flex gap-8 text-right">
                 <div>
                    <div className="text-xs text-teal-300 uppercase">夏季冷负荷</div>
                    <div className="text-2xl font-bold text-white">{calculatedLoad.cooling} <span className="text-sm">kW</span></div>
                 </div>
                 <div>
                    <div className="text-xs text-teal-300 uppercase">冬季热负荷</div>
                    <div className="text-2xl font-bold text-white">{calculatedLoad.heating} <span className="text-sm">kW</span></div>
                 </div>
              </div>
           </div>
           <div className="grid grid-cols-2 gap-6">
              <div 
                onClick={() => setSolutionType('wall')}
                className={`p-5 rounded-2xl border-2 cursor-pointer transition-all group ${solutionType === 'wall' ? 'border-emerald-500 bg-emerald-50' : 'border-slate-100 bg-white hover:border-slate-200'}`}
              >
                 <div className="flex justify-between items-start mb-3">
                    <div className={`p-2 rounded-lg transition-colors ${solutionType === 'wall' ? 'bg-emerald-200 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}><Box size={24}/></div>
                    {solutionType === 'wall' && <CheckCircle className="text-emerald-500" size={24}/>}
                 </div>
                 <h4 className="font-bold text-slate-800 text-lg">能源地下连续墙</h4>
                 <p className="text-sm text-slate-500 mt-1">利用围护结构进行换热，接触面积大，换热效率高。</p>
              </div>
              <div 
                onClick={() => setSolutionType('pile')}
                className={`p-5 rounded-2xl border-2 cursor-pointer transition-all group ${solutionType === 'pile' ? 'border-emerald-500 bg-emerald-50' : 'border-slate-100 bg-white hover:border-slate-200'}`}
              >
                 <div className="flex justify-between items-start mb-3">
                    <div className={`p-2 rounded-lg transition-colors ${solutionType === 'pile' ? 'bg-emerald-200 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}><Layers size={24}/></div>
                    {solutionType === 'pile' && <CheckCircle className="text-emerald-500" size={24}/>}
                 </div>
                 <h4 className="font-bold text-slate-800 text-lg">站底能量桩</h4>
                 <p className="text-sm text-slate-500 mt-1">利用车站抗拔桩或立柱桩进行换热，结构受力复杂。</p>
              </div>
           </div>
           {solutionType === 'wall' && (
              <InputSection title="地下连续墙物理参数" icon={Ruler}>
                 <InputField label="地连墙厚度" unit="mm" defaultValue="800" inputRef={register('wallThickness')} />
                 <InputField label="地连墙深度" unit="m" placeholder="e.g. 35.0" defaultValue="35" inputRef={register('wallDepth')} />
                 <InputField label="埋管间距" unit="mm" defaultValue="500" inputRef={register('pipeSpacing')} />
                 <InputField label="墙体热导率" unit="W/(m·K)" defaultValue="2.1" inputRef={register('wallCond')} />
              </InputSection>
           )}
           {solutionType === 'pile' && (
              <InputSection title="能量桩物理参数" icon={Ruler}>
                 <InputField label="桩径" unit="mm" defaultValue="1000" inputRef={register('pileDia')} />
                 <InputField label="桩长" unit="m" defaultValue="25" inputRef={register('pileLen')} />
                 <InputField label="桩间距 (纵向)" unit="m" defaultValue="6.0" inputRef={register('pileSpacingZ')} />
                 <InputField label="桩间距 (横向)" unit="m" defaultValue="6.5" inputRef={register('pileSpacingX')} />
              </InputSection>
           )}
       </div>
    )}
  </div>
  );
};

const BridgeInputView = ({ onBack, onCalculate }) => {
  const [step, setStep] = useState(1);
  const [calculatedLoad, setCalculatedLoad] = useState(null);
  const [solutionType, setSolutionType] = useState('pile');
  const [vizParams, setVizParams] = useState({});
  const params = useRef({});
  const register = (name) => (el) => params.current[name] = el;

  const handleCalcLoad = () => {
    // Mock calculation
    setCalculatedLoad({ heating: 1200, cooling: 800 }); 
    
    const currentParams = {};
    for (let key in params.current) {
        if(params.current[key]) currentParams[key] = params.current[key].value;
    }
    setVizParams(currentParams);
    setStep(2);
  };

  const handleSimulate = () => {
    const data = {};
    for (let key in params.current) { if(params.current[key]) data[key] = params.current[key].value; }
    data.solutionType = solutionType;
    onCalculate('bridge', data);
  };

  return (
    <div className="max-w-5xl mx-auto animate-fade-in pb-10">
      <PageHeader 
        title="桥梁工程能量桩设计" 
        subtitle={step === 1 ? "阶段一：输入桥梁结构尺寸计算热负荷" : "阶段二：选择方案与详细设计"} 
        onBack={step === 1 ? onBack : () => setStep(1)} 
        onCalculate={step === 1 ? handleCalcLoad : handleSimulate}
        calculateText={step === 1 ? "计算冷热负荷" : "开始仿真计算"}
      />
      
      {step === 1 && (
        <div className="animate-fade-in-right">
           <InputSection title="桥墩与承台几何" icon={Component}>
              <InputField label="桥墩高度" unit="m" placeholder="e.g. 15.0" defaultValue="15" inputRef={register('pierHeight')} />
              <InputField label="承台长度" unit="m" placeholder="e.g. 10.0" defaultValue="10" inputRef={register('capLength')} />
              <InputField label="承台宽度" unit="m" placeholder="e.g. 8.0" defaultValue="8" inputRef={register('capWidth')} />
              <InputField label="承台厚度" unit="m" placeholder="e.g. 2.5" defaultValue="2.5" inputRef={register('capThickness')} />
           </InputSection>
           <InputSection title="环境边界条件" icon={Wind}>
              <InputField label="平均风速" unit="m/s" placeholder="e.g. 3.5" defaultValue="3.5" inputRef={register('windSpeed')} />
              <InputField label="水流速度" unit="m/s" placeholder="e.g. 1.2" defaultValue="1.2" inputRef={register('waterSpeed')} />
              <InputField label="水体年平均温度" unit="°C" placeholder="e.g. 15.0" defaultValue="15.0" inputRef={register('waterTemp')} />
              <InputField label="桥面除冰热负荷" unit="W/m²" placeholder="冬季工况" defaultValue="200" inputRef={register('deicingLoad')} />
           </InputSection>
        </div>
      )}

      {step === 2 && (
        <div className="animate-fade-in-right space-y-6">
           {/* 3D Model Preview */}
           <div className="h-80 mb-6 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden relative group">
              <div className="absolute top-4 left-4 z-10 bg-white/90 backdrop-blur px-3 py-1 rounded-lg text-xs font-bold text-slate-600 border border-slate-200 shadow-sm flex items-center gap-2">
                 <Box size={14} className="text-violet-500"/> 桥梁基础初步模型
              </div>
              <div className="w-full h-full bg-slate-50/50">
                 <ModelViewer type="bridge" params={vizParams} activeComponent="all" />
              </div>
           </div>

           {/* Load Results */}
           <div className="bg-gradient-to-r from-violet-800 to-purple-900 rounded-2xl p-6 text-white shadow-lg flex justify-between items-center">
              <div>
                 <h3 className="text-lg font-bold mb-1 flex items-center gap-2"><Activity size={20}/> 桥面除冰/换热需求</h3>
                 <p className="text-violet-200 text-sm">基于环境风速与水流热交换估算</p>
              </div>
              <div className="flex gap-8 text-right">
                 <div>
                    <div className="text-xs text-violet-300 uppercase">除冰热负荷</div>
                    <div className="text-2xl font-bold text-white">{calculatedLoad.heating} <span className="text-sm">kW</span></div>
                 </div>
                 <div>
                    <div className="text-xs text-violet-300 uppercase">可提取冷量</div>
                    <div className="text-2xl font-bold text-white">{calculatedLoad.cooling} <span className="text-sm">kW</span></div>
                 </div>
              </div>
           </div>

           {/* Solution Selection */}
           <div className="grid grid-cols-2 gap-6">
              <div 
                onClick={() => setSolutionType('pile')}
                className={`p-5 rounded-2xl border-2 cursor-pointer transition-all group ${solutionType === 'pile' ? 'border-violet-500 bg-violet-50' : 'border-slate-100 bg-white hover:border-slate-200'}`}
              >
                 <div className="flex justify-between items-start mb-3">
                    <div className={`p-2 rounded-lg transition-colors ${solutionType === 'pile' ? 'bg-violet-200 text-violet-700' : 'bg-slate-100 text-slate-500'}`}><Layers size={24}/></div>
                    {solutionType === 'pile' && <CheckCircle className="text-violet-500" size={24}/>}
                 </div>
                 <h4 className="font-bold text-slate-800 text-lg">群桩基础换热</h4>
                 <p className="text-sm text-slate-500 mt-1">利用深水基础群桩与水体/土壤进行高效热交换。</p>
              </div>
              <div 
                onClick={() => setSolutionType('pier')}
                className={`p-5 rounded-2xl border-2 cursor-pointer transition-all group ${solutionType === 'pier' ? 'border-violet-500 bg-violet-50' : 'border-slate-100 bg-white hover:border-slate-200'}`}
              >
                 <div className="flex justify-between items-start mb-3">
                    <div className={`p-2 rounded-lg transition-colors ${solutionType === 'pier' ? 'bg-violet-200 text-violet-700' : 'bg-slate-100 text-slate-500'}`}><Component size={24}/></div>
                    {solutionType === 'pier' && <CheckCircle className="text-violet-500" size={24}/>}
                 </div>
                 <h4 className="font-bold text-slate-800 text-lg">桥墩结构换热</h4>
                 <p className="text-sm text-slate-500 mt-1">直接利用大体积混凝土桥墩作为热交换器。</p>
              </div>
           </div>

           {/* Detailed Inputs */}
           {solutionType === 'pile' && (
              <InputSection title="群桩物理参数" icon={Layers}>
                 <InputField label="桩基数量" unit="根" placeholder="e.g. 16" defaultValue="9" inputRef={register('pileCount')} />
                 <InputField label="桩径" unit="mm" defaultValue="1200" inputRef={register('pileDiameter')} />
                 <InputField label="桩长" unit="m" placeholder="e.g. 45.0" defaultValue="25" inputRef={register('pileLength')} />
                 <InputField label="桩间距" unit="m" placeholder="e.g. 4.0" defaultValue="3.0" inputRef={register('pileSpacing')} />
              </InputSection>
           )}
           
           {solutionType === 'pier' && (
              <InputSection title="桥墩换热管布置" icon={Component}>
                 <InputField label="换热管间距" unit="mm" defaultValue="300" inputRef={register('pipeSpacing')} />
                 <InputField label="埋管深度" unit="mm" defaultValue="100" inputRef={register('pipeDepth')} />
                 <InputField label="回路数量" unit="个" defaultValue="20" inputRef={register('loops')} />
              </InputSection>
           )}
        </div>
      )}
    </div>
  );
};

const CalculationResultView = ({ type, params, onBack }) => {
  const [algorithm, setAlgorithm] = useState('pinn'); 
  const [activeComponent, setActiveComponent] = useState('all'); 

  const getComponentOptions = () => {
      const base = [{ id: 'all', label: '整体模型' }];
      if (type === 'metro') {
          base.push({ id: 'station', label: '车站主体' });
          if (params.solutionType === 'wall') base.push({ id: 'wall', label: '地下连续墙' });
          if (params.solutionType === 'pile') base.push({ id: 'pile', label: '站底能量桩' });
      } else if (type === 'residential') {
          base.push({ id: 'pile', label: '桩基系统' }, { id: 'raft', label: '筏板基础' });
      } else {
          base.push({ id: 'pile', label: '群桩基础' }, { id: 'pier', label: '桥墩承台' });
      }
      return base;
  };

  const currentComponents = getComponentOptions();
  const results = { heat: 125.4, temp: 18.2, stress: 12.5, confidence: '98.5%' }; 

  return (
    <div className="max-w-7xl mx-auto animate-fade-in pb-10 h-[calc(100vh-100px)] flex flex-col">
       <div className="flex items-center justify-between mb-4 shrink-0">
          <button onClick={onBack} className="flex items-center text-slate-500 hover:text-blue-600 transition-colors group font-medium">
             <ArrowLeft size={18} className="mr-2 group-hover:-translate-x-1 transition-transform" /> 返回参数设计
          </button>
          <div className="flex gap-3">
             <button className="px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-lg shadow-sm text-sm font-medium hover:bg-slate-50 flex items-center gap-2">
                <FileText size={16}/> 导出报告
             </button>
             <button className="px-4 py-2 bg-blue-600 text-white rounded-lg shadow-md text-sm font-medium hover:bg-blue-700 flex items-center gap-2">
                <Save size={16}/> 保存结果
             </button>
          </div>
       </div>

       <div className="flex-1 grid grid-cols-1 lg:grid-cols-4 gap-6 min-h-0">
          <div className="lg:col-span-1 flex flex-col gap-6">
             <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
                <h3 className="font-bold text-slate-800 flex items-center gap-2 mb-4"><Cpu size={18} className="text-blue-500"/> 计算算法</h3>
                <div className="space-y-2">
                   {['pinn', 'fem', 'analytical'].map(algo => (
                       <button key={algo} onClick={() => setAlgorithm(algo)} className={`w-full text-left px-4 py-3 rounded-xl border transition-all ${algorithm === algo ? 'border-blue-500 bg-blue-50/50 text-blue-700 shadow-sm' : 'border-slate-100 bg-slate-50 text-slate-600 hover:bg-slate-100'}`}>
                          <span className="font-bold block text-sm uppercase">{algo === 'pinn' ? 'PINN 神经网络' : algo === 'fem' ? '数值模拟 (FEM)' : '解析解法'}</span>
                       </button>
                   ))}
                </div>
             </div>
             <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 flex-1">
                <h3 className="font-bold text-slate-800 flex items-center gap-2 mb-4"><Layers size={18} className="text-emerald-500"/> 结构筛选</h3>
                <div className="space-y-2">
                   {currentComponents.map((comp) => (
                      <button key={comp.id} onClick={() => setActiveComponent(comp.id)} className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border transition-all ${activeComponent === comp.id ? 'border-emerald-500 bg-emerald-50/50 text-emerald-700 shadow-sm' : 'border-slate-100 bg-slate-50 text-slate-600 hover:bg-slate-100'}`}>
                         <span className="font-medium text-sm">{comp.label}</span>
                         {activeComponent === comp.id && <CheckCircle size={14} />}
                      </button>
                   ))}
                </div>
             </div>
          </div>
          <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-200 p-1 flex flex-col">
             <div className="p-3 border-b border-slate-100 flex justify-between items-center">
                <h3 className="font-bold text-slate-800 flex items-center gap-2"><Box size={18} className="text-blue-500"/> 可视化模型</h3>
                <span className="text-xs bg-slate-100 text-slate-500 px-2 py-1 rounded font-mono">{algorithm.toUpperCase()}</span>
             </div>
             <div className="flex-1 relative bg-slate-50 rounded-xl overflow-hidden m-1">
                <ModelViewer type={type} params={params} activeComponent={activeComponent} />
             </div>
          </div>
          <div className="lg:col-span-1 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col overflow-hidden">
             <div className="p-4 border-b border-slate-100 bg-slate-50/50">
                <h3 className="font-bold text-slate-800 flex items-center gap-2"><Activity size={18} className="text-violet-500"/> 结果分析</h3>
             </div>
             <div className="p-5 space-y-6 overflow-y-auto">
                <div>
                   <label className="text-xs font-bold text-slate-400 uppercase">系统总换热量</label>
                   <div className="text-3xl font-bold text-slate-800 mt-1">{results.heat} <span className="text-sm font-medium text-slate-500">kW</span></div>
                </div>
                {algorithm === 'pinn' && (
                   <div className="p-3 bg-blue-50 rounded-xl border border-blue-100">
                      <label className="text-xs font-bold text-blue-600">PINN 模型置信度</label>
                      <div className="text-lg font-bold text-slate-800 mt-1">{results.confidence}</div>
                   </div>
                )}
                <div className="space-y-3">
                   <div className="flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-xs font-bold text-slate-500">平均出口温度</span>
                      <span className="text-sm font-bold text-slate-800">{results.temp} °C</span>
                   </div>
                   <div className="flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-xs font-bold text-slate-500">桩身最大应力</span>
                      <span className="text-sm font-bold text-slate-800">{results.stress} MPa</span>
                   </div>
                </div>
                <div>
                   <label className="text-xs font-bold text-slate-400 uppercase mb-2 block">温度分布趋势</label>
                   <div className="h-20 flex items-end gap-1">
                      {[40, 65, 80, 55, 70, 90, 60, 45].map((h, i) => (
                         <div key={i} className="flex-1 bg-slate-100 rounded-t-sm relative group">
                            <div className={`absolute bottom-0 w-full rounded-t-sm transition-all duration-500 ${algorithm === 'pinn' ? 'bg-indigo-500' : 'bg-blue-500'}`} style={{height: `${h}%`}}></div>
                         </div>
                      ))}
                   </div>
                </div>
             </div>
          </div>
       </div>
    </div>
  );
};

const App = () => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [authMode, setAuthMode] = useState('login'); 
  const [currentView, setCurrentView] = useState('dashboard'); 
  const [isLoading, setIsLoading] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [calculationData, setCalculationData] = useState({ type: null, params: {} });

  const handleLogin = () => { setIsLoading(true); setTimeout(() => { setIsLoggedIn(true); setIsLoading(false); }, 800); };
  const handleRegister = () => { setIsLoading(true); setTimeout(() => { setIsLoggedIn(true); setIsLoading(false); }, 1000); };
  
  const handleModuleClick = (moduleName) => {
    if (moduleName === '住宅建筑') setCurrentView('residential-input');
    if (moduleName === '地铁车站') setCurrentView('metro-input');
    if (moduleName === '桥梁工程') setCurrentView('bridge-input');
    setShowNotifications(false);
  };
  
  const handleStartCalculation = (type, params) => {
    setCalculationData({ type, params });
    setCurrentView('calculation-result');
  };
  
  const navItems = [
      { label: '工作台', id: 'dashboard' },
      { label: '项目管理', id: 'projects' },
      { label: '知识库', id: 'knowledge' }
  ];

  const renderContent = () => {
    switch(currentView) {
      case 'profile':
        return <ProfileView onBack={() => setCurrentView('dashboard')} />;
      case 'settings':
        return <SettingsView onBack={() => setCurrentView('dashboard')} />;
      case 'help':
        return <HelpView onBack={() => setCurrentView('dashboard')} />;
      case 'projects':
        return <ProjectsView />;
      case 'knowledge':
        return <KnowledgeView />;
      case 'residential-input':
        return <ResidentialInputView onBack={() => setCurrentView('dashboard')} onCalculate={handleStartCalculation} />;
      case 'metro-input':
        return <MetroInputView onBack={() => setCurrentView('dashboard')} onCalculate={handleStartCalculation} />;
      case 'bridge-input':
        return <BridgeInputView onBack={() => setCurrentView('dashboard')} onCalculate={handleStartCalculation} />;
      case 'calculation-result':
        return <CalculationResultView 
                  type={calculationData.type} 
                  params={calculationData.params} 
                  onBack={() => setCurrentView(`${calculationData.type}-input`)} 
               />;
      default:
        // Dashboard
        return (
          <>
            <div className="text-center mb-16 space-y-2 animate-fade-in">
              <h2 className="text-4xl font-bold text-slate-800">EnergyPile Cloud</h2>
              <p className="text-slate-500">Web SaaS 应用端用户流程</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-20 max-w-6xl mx-auto animate-fade-in-up">
              <FeatureCard title="住宅建筑" subTitle="(Residential Building)" CustomIcon={ResidentialSceneIcon} onClick={() => handleModuleClick("住宅建筑")} />
              <FeatureCard title="地铁车站" subTitle="(Metro Station)" CustomIcon={MetroSceneIcon} onClick={() => handleModuleClick("地铁车站")} />
              <FeatureCard title="桥梁工程" subTitle="(Bridge Project)" CustomIcon={BridgeSceneIcon} onClick={() => handleModuleClick("桥梁工程")} />
              <FeatureCard title="待更新功能" subTitle="(Coming Soon)" CustomIcon={ConstructionSceneIcon} disabled={true} />
            </div>

            <div className="max-w-6xl mx-auto animate-fade-in-up delay-100">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-slate-800">Recent Projects</h3>
                <button 
                  onClick={() => setCurrentView('projects')}
                  className="text-sm text-blue-600 font-medium hover:underline flex items-center gap-1"
                >
                  View All <ChevronRight size={16}/>
                </button>
              </div>

              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/30">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input type="text" placeholder="Filter projects..." className="pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 w-64 shadow-sm" />
                  </div>
                  <button className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors shadow-lg shadow-slate-200">
                    <Plus size={16} /> New Project
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500">
                      <tr>
                        <th className="px-6 py-4">Project Name</th>
                        <th className="px-6 py-4">Type</th>
                        <th className="px-6 py-4">Last Modified</th>
                        <th className="px-6 py-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {MOCK_PROJECTS.slice(0, 4).map((project) => (
                        <tr key={project.id} className="hover:bg-blue-50/30 transition-colors group">
                          <td className="px-6 py-4">
                            <div className="font-medium text-slate-900">{project.name}</div>
                            <div className="text-xs text-slate-400 mt-1">{project.id}</div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2 text-slate-600">
                               <span className={`w-2 h-2 rounded-full ${project.type.includes('住宅') ? 'bg-green-400' : project.type.includes('地铁') ? 'bg-slate-500' : 'bg-blue-500'}`}></span>
                              {project.type}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-slate-500">{project.lastModified}</td>
                          <td className="px-6 py-4 text-right">
                            <button className="p-2 hover:bg-white hover:shadow-md rounded-lg text-slate-400 hover:text-blue-600 transition-all border border-transparent hover:border-slate-100">
                              <ChevronRight size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </>
        );
    }
  };

  if (!isLoggedIn) {
      return (
        <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center relative overflow-hidden font-sans">
          <div className="absolute top-0 left-0 w-full h-1/2 bg-blue-600/5 skew-y-[-3deg] origin-top-left transform -translate-y-20"></div>
          <div className="absolute bottom-0 right-0 w-2/3 h-1/2 bg-indigo-600/5 skew-y-[3deg] origin-bottom-right transform translate-y-20"></div>
          <div className="relative z-10 bg-white p-10 rounded-3xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)] border border-slate-100 w-full max-w-[420px] transition-all duration-300">
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 shadow-blue-200 shadow-xl mb-4">
                <Component className="text-white" size={32} />
              </div>
              <h1 className="text-2xl font-bold text-slate-800 mb-2">{authMode === 'login' ? 'EnergyPile Cloud' : '创建新账户'}</h1>
              <p className="text-slate-500 text-sm">{authMode === 'login' ? 'Web SaaS 应用端用户流程' : '开始您的能量桩高效设计之旅'}</p>
            </div>
            <div className="space-y-4">
              {authMode === 'register' && (
                 <div className="animate-fade-in-down">
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">姓名</label>
                    <div className="relative">
                      <input type="text" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 pl-10 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all hover:bg-slate-50" placeholder="您的真实姓名" />
                      <User size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    </div>
                 </div>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">工作邮箱</label>
                <div className="relative">
                   <input type="email" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 pl-10 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all hover:bg-slate-50" placeholder="name@company.com" />
                   <Mail size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">密码</label>
                <div className="relative">
                   <input type="password" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 pl-10 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all hover:bg-slate-50" placeholder="••••••••" />
                   <Lock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                </div>
              </div>
              {authMode === 'register' && (
                  <div className="animate-fade-in-up">
                     <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">确认密码</label>
                     <div className="relative">
                        <input type="password" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 pl-10 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all hover:bg-slate-50" placeholder="••••••••" />
                        <CheckCircle size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                     </div>
                  </div>
              )}
              <button onClick={authMode === 'login' ? handleLogin : handleRegister} disabled={isLoading} className="w-full mt-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold py-3.5 rounded-xl shadow-lg shadow-blue-500/30 active:scale-[0.98] transition-all flex justify-center items-center gap-2">
                {isLoading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <>{authMode === 'login' ? '登录系统' : '创建账户'} <ChevronRight size={16} /></>}
              </button>
              <div className="text-center pt-2">
                 <button onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')} className="text-sm text-slate-500 hover:text-blue-600 font-medium transition-colors">
                    {authMode === 'login' ? '没有账号？立即注册' : '已有账号？返回登录'}
                 </button>
              </div>
            </div>
            <div className="mt-6 pt-6 border-t border-slate-100 flex justify-between text-xs text-slate-400"><span>v2.4.0 Release</span><span>© 2024 EnergyPile Inc.</span></div>
          </div>
        </div>
      );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] font-sans text-slate-800">
      <header className="bg-white/80 backdrop-blur-md sticky top-0 z-50 border-b border-slate-200/60">
        <div className="max-w-7xl mx-auto px-6 h-18 flex items-center justify-between py-4">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => { setCurrentView('dashboard'); setShowNotifications(false); }}>
            <div className="bg-blue-600 p-1.5 rounded-lg shadow-sm">
              <Component className="text-white" size={20} />
            </div>
            <span className="text-lg font-bold text-slate-800 tracking-tight">EnergyPile Cloud</span>
          </div>
          <div className="flex items-center gap-6">
            <nav className="hidden md:flex items-center gap-1 text-sm font-medium text-slate-500">
               {navItems.map((item) => (
                 <a key={item.id} href="#" onClick={(e) => { e.preventDefault(); setCurrentView(item.id); setShowNotifications(false); }} className={`px-4 py-2 rounded-lg hover:bg-slate-50 hover:text-blue-600 transition-colors ${currentView === item.id ? 'text-blue-600 bg-blue-50/50' : ''}`}>{item.label}</a>
               ))}
            </nav>
            <div className="h-5 w-px bg-slate-200"></div>
            <div className="flex items-center gap-4">
              <div className="relative">
                <button onClick={() => setShowNotifications(!showNotifications)} className={`relative p-2 transition-colors focus:outline-none rounded-full hover:bg-slate-100 ${showNotifications ? 'text-blue-600 bg-slate-100' : 'text-slate-400 hover:text-slate-600'}`}>
                  <Bell size={20} /><span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
                </button>
                {showNotifications && (
                  <div className="absolute top-full right-0 mt-4 w-80 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-50 animate-in fade-in slide-in-from-top-5 duration-200">
                    <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                        <h3 className="font-bold text-slate-700">消息通知 (2)</h3><button className="text-xs text-blue-600 hover:text-blue-700 font-medium">全部已读</button>
                    </div>
                    <div className="max-h-[400px] overflow-y-auto">
                      {MOCK_NOTIFICATIONS.map((item) => (
                         <div key={item.id} className="p-4 border-b border-slate-50 hover:bg-slate-50 transition-colors cursor-pointer group">
                            <div className="flex gap-3">
                               <div className="mt-0.5">{item.type === 'success' && <CheckCircle size={16} className="text-emerald-500" />}{item.type === 'info' && <Info size={16} className="text-blue-500" />}{item.type === 'warning' && <AlertCircle size={16} className="text-amber-500" />}</div>
                               <div className="flex-1"><div className="flex justify-between items-start"><h4 className={`text-sm font-bold mb-1 transition-colors ${!item.read ? 'text-slate-800' : 'text-slate-500'}`}>{item.title}</h4>{!item.read && <div className="w-2 h-2 rounded-full bg-red-500 mt-1.5"></div>}</div><p className="text-xs text-slate-500 mb-2 leading-relaxed">{item.content}</p><span className="text-[10px] text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">{item.time}</span></div>
                            </div>
                         </div>
                      ))}
                    </div>
                    <div className="p-3 text-center border-t border-slate-100 bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer"><span className="text-xs font-medium text-slate-500">查看历史消息</span></div>
                  </div>
                )}
              </div>
              <div className="relative group">
                <div className="flex items-center gap-3 pl-2 cursor-pointer pb-2 pt-2" onClick={() => setShowNotifications(false)}>
                  <div className="text-right hidden sm:block"><p className="text-sm font-bold text-slate-700 group-hover:text-blue-600 transition-colors">李工程师</p></div>
                  <div className="w-9 h-9 bg-slate-100 rounded-full overflow-hidden border border-slate-200 group-hover:border-blue-400 group-hover:shadow-md transition-all flex items-center justify-center text-slate-400"><User size={20} /></div>
                </div>
                <div className="absolute top-full right-0 mt-0 w-64 bg-white rounded-2xl shadow-xl border border-slate-100 p-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 transform origin-top-right z-50">
                   <div className="p-4 border-b border-slate-50 bg-slate-50/50 rounded-t-xl mb-1">
                      <div className="flex items-center gap-3 mb-2"><div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center"><User size={20} /></div><div><p className="text-sm font-bold text-slate-800">李工程师</p><p className="text-xs text-slate-500">高级结构设计师</p></div></div><p className="text-xs text-slate-400 break-all font-mono">engineer.li@energypile.com</p>
                   </div>
                   <div className="py-1 space-y-0.5">
                      <button onClick={() => { setCurrentView('profile'); setShowNotifications(false); }} className="w-full text-left px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 hover:text-blue-600 rounded-lg flex items-center gap-3 transition-colors"><User size={16} /> 个人资料</button>
                      <button onClick={() => { setCurrentView('settings'); setShowNotifications(false); }} className="w-full text-left px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 hover:text-blue-600 rounded-lg flex items-center gap-3 transition-colors"><Settings size={16} /> 账户设置</button>
                      <button onClick={() => { setCurrentView('help'); setShowNotifications(false); }} className="w-full text-left px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 hover:text-blue-600 rounded-lg flex items-center gap-3 transition-colors"><HelpCircle size={16} /> 帮助与反馈</button>
                      <div className="h-px bg-slate-100 my-1 mx-2"></div>
                      <button onClick={() => { setIsLoggedIn(false); setShowNotifications(false); }} className="w-full text-left px-3 py-2 text-sm text-red-500 hover:bg-red-50 rounded-lg flex items-center gap-3 transition-colors"><LogOut size={16} /> 退出登录</button>
                   </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-6 py-12">{renderContent()}</main>
    </div>
  );
};

export default App;