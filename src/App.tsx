import { useState, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Zap,
  Cpu,
  Activity,
  Settings,
  Sun,
  Clock,
  ShieldAlert,
  Upload,
  RefreshCw,
  Maximize2,
  Gauge,
  RotateCcw,
  Layers,
  FileText,
  TrendingUp,
  BarChart2,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { SimulationConfig, PerformanceData } from "./types";
import { useSolarModel } from "./hooks/useSolarModel";
import { SolarScene } from "./components/SolarScene";
import { AnalyticsView } from "./components/AnalyticsView";

export default function App() {
  // 1. Simulation Config State
  const [config, setConfig] = useState<SimulationConfig>({
    mode: "instanced",
    panelCount: 4000,
    rows: 40,
    cols: 100,
    spacingX: 3,
    spacingZ: 5.7,
    tiltAngle: 25,
    autoTrack: true,
    timeOfDay: 12.0, // Mid-day
    panelColor: "#0a192f", // Slate Navy
    anomalyRatio: 0.03, // 3% anomalies (broken trackers)
    selectedPreset: "cinematic",
  });

  // Active view: visualizer vs. static analytics
  const [activeTab, setActiveTab] = useState<"visualizer" | "physics">(
    "visualizer",
  );

  // 2. Performance Tracking State (Throttled from 3D Canvas)
  const [stats, setStats] = useState<PerformanceData>({
    fps: 60,
    frameTime: 0,
    drawCalls: 0,
    triangles: 0,
    geometries: 0,
    points: 0,
  });

  // 3. Hook for Loading Default and Custom GLB Models
  const {
    extractedMeshes,
    modelInfo,
    error: modelError,
    isLoading: modelLoading,
    loadProceduralModel,
    loadModelFromUrl,
    setError: setModelError,
  } = useSolarModel();

  // 4. File Drag and Drop / Selection State
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Handle local GLB upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processGlbFile(file);
  };

  const processGlbFile = (file: File) => {
    if (!file.name.endsWith(".glb") && !file.name.endsWith(".gltf")) {
      setModelError(
        "Invalid file type. Please upload a binary GLB (.glb) or GLTF (.gltf) file.",
      );
      return;
    }
    const fileUrl = URL.createObjectURL(file);
    loadModelFromUrl(fileUrl, file.name, true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processGlbFile(file);
    }
  };

  // 5. Environmental & Power Computations
  const powerMetrics = useMemo(() => {
    const { panelCount, timeOfDay, tiltAngle, autoTrack, anomalyRatio } =
      config;

    // Irradiance curve: 0 at 6:00, 1.0 at 12:00, 0 at 18:00
    const sunIrradiance = Math.max(
      0,
      Math.sin(((timeOfDay - 6) / 12) * Math.PI),
    );

    // Angle tracking calculations
    const sunAngleDeg = ((timeOfDay - 12) / 6) * 90;
    const activeTilt = autoTrack
      ? Math.max(-45, Math.min(45, sunAngleDeg))
      : tiltAngle;
    const alignmentCos = Math.max(
      0,
      Math.cos(((activeTilt - sunAngleDeg) * Math.PI) / 180),
    );

    // Base wattage rating: 450W per panel
    const basePowerMW = 450 * 1e-6; // 0.00045 MW

    // Quantities
    const anomalyCount = Math.round(panelCount * anomalyRatio);
    const dirtyCount = Math.round(panelCount * 0.12); // fixed 12% dust accumulation
    const optimalCount = Math.max(0, panelCount - anomalyCount - dirtyCount);

    // Compute live generating capacities
    const powerOptimal =
      optimalCount * basePowerMW * sunIrradiance * alignmentCos;
    const powerDirty =
      dirtyCount * basePowerMW * sunIrradiance * alignmentCos * 0.82; // 18% loss due to dust
    // Anomalies are completely non-functional (broken trackers/inverters)
    const powerAnomalies = 0;

    const currentOutputMW = Math.max(0, powerOptimal + powerDirty);
    const maxCapacityMW = panelCount * basePowerMW;
    const efficiencyPct =
      maxCapacityMW > 0 ? (currentOutputMW / maxCapacityMW) * 100 : 0;

    // Estimate CO2 avoided: 0.4 kg of CO2 avoided per kWh produced
    // Assuming 5 peak sun-hours, simulated daily yield
    const estimatedDailyMWh = currentOutputMW * 5.2;
    const dailyCo2SavedKg = estimatedDailyMWh * 400; // 400kg CO2 per MWh

    return {
      currentOutput: parseFloat(currentOutputMW.toFixed(2)),
      maxCapacity: parseFloat(maxCapacityMW.toFixed(2)),
      efficiency: parseFloat(efficiencyPct.toFixed(1)),
      dailyYield: parseFloat(estimatedDailyMWh.toFixed(1)),
      co2Saved: parseFloat(dailyCo2SavedKg.toFixed(0)),
      anomalyCount,
      dirtyCount,
    };
  }, [config]);

  // Handle panel count adjustments with appropriate grids
  const handlePanelCountChange = (count: number) => {
    // Generate logical aspect ratio grids for layout (e.g. 1:2 or 1:3 rows to columns ratio)
    const cols = Math.ceil(Math.sqrt(count * 2.5));
    const rows = Math.ceil(count / cols);
    setConfig((prev) => ({
      ...prev,
      panelCount: count,
      rows,
      cols,
    }));
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col font-sans select-none antialiased">
      {/* HEADER SECTION */}
      <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-md px-6 py-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 z-10 shrink-0">
        <div className="flex items-center gap-3">
          <div className="bg-gradient-to-tr from-amber-500 to-amber-300 p-2.5 rounded-xl shadow-lg shadow-amber-500/10">
            <Zap className="h-6 w-6 text-slate-950 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-slate-100">
                Adani Solar-Farm Emulator
              </h1>
              <span className="bg-amber-500/10 text-amber-400 text-[10px] font-bold px-2 py-0.5 rounded-full border border-amber-500/20 uppercase tracking-wide">
                GPU Benchmark
              </span>
            </div>
            <p className="text-xs text-slate-400">
              High-fidelity WebGL GPU Instancing and tracker orientation
              simulator.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 p-1 rounded-lg">
          <button
            onClick={() => setActiveTab("visualizer")}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-all ${
              activeTab === "visualizer"
                ? "bg-slate-800 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Live Visualizer
          </button>
          <button
            onClick={() => setActiveTab("physics")}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-all ${
              activeTab === "physics"
                ? "bg-slate-800 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Performance & Analytics
          </button>
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
        {/* LEFT COLUMN: CONTROL ROOM & CONFIGURATIONS */}
        <aside className="w-full lg:w-[400px] border-r border-slate-800 bg-slate-950/60 overflow-y-auto p-5 flex flex-col gap-5 select-none shrink-0 scrollbar-thin">
          {/* CARD 1: BENCHMARK MODE SELECTOR */}
          <section className="bg-slate-900/60 border border-slate-800 p-4 rounded-2xl flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-emerald-400" />
                <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  Rendering Core
                </h3>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase tracking-wider ${
                  config.mode === "instanced"
                    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                    : "bg-rose-500/10 text-rose-400 border-rose-500/20 animate-pulse"
                }`}
              >
                {config.mode === "instanced"
                  ? "Instancing ON"
                  : "Instancing OFF"}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 bg-slate-950/80 p-1 rounded-xl border border-slate-800/80">
              <button
                type="button"
                onClick={() => setConfig((p) => ({ ...p, mode: "instanced" }))}
                className={`py-2 px-3 rounded-lg text-xs font-semibold flex flex-col items-center justify-center gap-1 transition-all ${
                  config.mode === "instanced"
                    ? "bg-emerald-500 text-slate-950 font-bold shadow-md shadow-emerald-500/10"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>GPU Instanced</span>
              </button>
              <button
                type="button"
                onClick={() => setConfig((p) => ({ ...p, mode: "standard" }))}
                className={`py-2 px-3 rounded-lg text-xs font-semibold flex flex-col items-center justify-center gap-1 transition-all ${
                  config.mode === "standard"
                    ? "bg-rose-500 text-white font-bold shadow-md shadow-rose-500/10"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
                }`}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Standard (Slow)</span>
              </button>
            </div>

            <p className="text-[11px] text-slate-400 leading-normal">
              {config.mode === "instanced"
                ? "GPU Instancing compiles geometries in VRAM. It scales to tens of thousands of panels in 1 single draw call."
                : "Standard mode spawns a unique mesh for every sub-part of every panel. Causes draw call scaling spikes that drag down performance."}
            </p>
          </section>

          {/* CARD 2: SCALE CONTROLS */}
          <section className="bg-slate-900/60 border border-slate-800 p-4 rounded-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Maximize2 className="h-4 w-4 text-amber-400" />
                <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  Field Scale
                </h3>
              </div>
              <span className="font-mono text-xs font-bold bg-slate-950 px-2 py-0.5 border border-slate-800 rounded text-amber-400">
                {config.panelCount.toLocaleString()} panels
              </span>
            </div>

            {/* Panel count slider */}
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Total Panels</span>
                <span className="text-[10px] text-slate-500">
                  {config.rows} x {config.cols} Grid
                </span>
              </div>
              <input
                type="range"
                min="100"
                max="25000"
                step="100"
                value={config.panelCount}
                onChange={(e) =>
                  handlePanelCountChange(parseInt(e.target.value))
                }
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
              />
              <div className="flex justify-between text-[9px] text-slate-500 font-mono">
                <span>100</span>
                <span>5k</span>
                <span>10k</span>
                <span>15k</span>
                <span>20k</span>
                <span>25k</span>
              </div>
            </div>

            {/* Grid Spacing */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] text-slate-400 uppercase tracking-wide">
                  X Spacing (Row)
                </span>
                <div className="flex items-center justify-between bg-slate-950 px-2 py-1.5 rounded-lg border border-slate-800 text-xs">
                  <input
                    type="number"
                    step="0.1"
                    min="2.4"
                    max="6"
                    value={config.spacingX}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        spacingX: parseFloat(e.target.value) || 2.4,
                      }))
                    }
                    className="w-12 bg-transparent text-slate-200 outline-none font-mono"
                  />
                  <span className="text-[10px] text-slate-500">m</span>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[10px] text-slate-400 uppercase tracking-wide">
                  Z Spacing (Col)
                </span>
                <div className="flex items-center justify-between bg-slate-950 px-2 py-1.5 rounded-lg border border-slate-800 text-xs">
                  <input
                    type="number"
                    step="0.1"
                    min="3"
                    max="8"
                    value={config.spacingZ}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        spacingZ: parseFloat(e.target.value) || 4,
                      }))
                    }
                    className="w-12 bg-transparent text-slate-200 outline-none font-mono"
                  />
                  <span className="text-[10px] text-slate-500">m</span>
                </div>
              </div>
            </div>
          </section>

          {/* CARD 3: TRACKING & SOLAR SIMULATOR */}
          <section className="bg-slate-900/60 border border-slate-800 p-4 rounded-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sun
                  className="h-4 w-4 text-amber-400 animate-spin"
                  style={{ animationDuration: "30s" }}
                />
                <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  Sun & Tracker Alignment
                </h3>
              </div>
              <span className="font-mono text-xs font-bold bg-slate-950 px-2 py-0.5 border border-slate-800 rounded text-amber-400 flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {Math.floor(config.timeOfDay).toString().padStart(2, "0")}:
                {Math.round((config.timeOfDay % 1) * 60)
                  .toString()
                  .padStart(2, "0")}
              </span>
            </div>

            {/* Time of Day */}
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Time of Day (Sun Position)</span>
                <span className="text-[10px] text-amber-500">
                  {config.timeOfDay < 6 || config.timeOfDay > 18
                    ? "Night / Parking"
                    : "Solar Yield Active"}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="24"
                step="0.1"
                value={config.timeOfDay}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    timeOfDay: parseFloat(e.target.value),
                  }))
                }
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
              />
              <div className="flex justify-between text-[9px] text-slate-500 font-mono">
                <span>Midnight</span>
                <span>6am</span>
                <span>Noon</span>
                <span>6pm</span>
                <span>Midnight</span>
              </div>
            </div>

            {/* Auto Tracker Checkbox */}
            <div className="flex items-center justify-between bg-slate-950/60 border border-slate-800/80 p-2.5 rounded-xl">
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-slate-300">
                  Astronomical Sun-Tracking
                </span>
                <span className="text-[10px] text-slate-500">
                  Panels tilt dynamically to face the sun
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.autoTrack}
                  onChange={(e) =>
                    setConfig((p) => ({ ...p, autoTrack: e.target.checked }))
                  }
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-slate-300 after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-500 peer-checked:after:bg-slate-950"></div>
              </label>
            </div>

            {/* Manual Tilt Slider (only visible if AutoTrack is off) */}
            <AnimatePresence>
              {!config.autoTrack && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex flex-col gap-1.5 pt-1 overflow-hidden"
                >
                  <div className="flex justify-between text-[11px] text-slate-400">
                    <span>Manual Tracker Tilt Angle</span>
                    <span className="font-mono text-amber-400 font-bold">
                      {config.tiltAngle}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min="-45"
                    max="45"
                    step="1"
                    value={config.tiltAngle}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        tiltAngle: parseInt(e.target.value),
                      }))
                    }
                    className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                  />
                  <div className="flex justify-between text-[9px] text-slate-500 font-mono">
                    <span>-45° (East)</span>
                    <span>0° (Flat)</span>
                    <span>+45° (West)</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* CARD 4: FAULT SIMULATOR */}
          <section className="bg-slate-900/60 border border-slate-800 p-4 rounded-2xl flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-rose-400" />
                <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  SCADA Fault Injector
                </h3>
              </div>
              <span className="font-mono text-xs font-bold bg-slate-950 px-2 py-0.5 border border-slate-800 rounded text-rose-400">
                {(config.anomalyRatio * 100).toFixed(0)}% fail
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Inverter/Tracker Failures</span>
                <span className="text-[10px] text-rose-400 font-bold">
                  {powerMetrics.anomalyCount} panels locked
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="0.1"
                step="0.01"
                value={config.anomalyRatio}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    anomalyRatio: parseFloat(e.target.value),
                  }))
                }
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-rose-500"
              />
              <div className="flex justify-between text-[9px] text-slate-500 font-mono">
                <span>0% (Perfect)</span>
                <span>3%</span>
                <span>5%</span>
                <span>10% (Critical)</span>
              </div>
            </div>

            <p className="text-[10px] text-slate-400 leading-normal">
              Simulates electrical/mechanical grid anomalies. Failed panels
              remain static (non-tracking) and illuminate in{" "}
              <strong className="text-rose-400">Coral Red</strong> inside the
              visualizer, indicating telemetry dropouts.
            </p>
          </section>

          {/* CARD 5: GLB MODEL MANAGER (THE EXACT FEATURE REQUEST) */}
          <section className="bg-slate-900/60 border border-slate-800 p-4 rounded-2xl flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Upload className="h-4 w-4 text-blue-400" />
              <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Model Asset Manager
              </h3>
            </div>

            {/* Drag and drop zone */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center gap-1.5 ${
                isDragging
                  ? "border-blue-500 bg-blue-500/5"
                  : modelError
                    ? "border-rose-800 bg-rose-950/20"
                    : "border-slate-800 hover:border-blue-500/50 hover:bg-slate-950/50"
              }`}
            >
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept=".glb,.gltf"
                className="hidden"
              />
              <Upload
                className={`h-5 w-5 ${isDragging ? "text-blue-400 animate-bounce" : "text-slate-400"}`}
              />
              <span className="text-xs font-medium text-slate-300">
                {modelLoading ? "Compiling model..." : "Drop custom GLB here"}
              </span>
              <span className="text-[9px] text-slate-500">
                or click to browse local files
              </span>
            </div>

            {/* Error messaging */}
            {modelError && (
              <div className="bg-rose-500/10 border border-rose-500/20 p-2.5 rounded-lg text-[10px] text-rose-400 flex items-start gap-1.5 leading-normal">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>{modelError}</span>
              </div>
            )}

            {/* Loaded model info */}
            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 flex flex-col gap-1">
              <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">
                Active Asset
              </span>
              <span className="text-xs font-mono font-bold text-slate-200 truncate">
                {modelInfo.name}
              </span>
              <div className="flex justify-between text-[10px] text-slate-400 font-mono mt-1 pt-1 border-t border-slate-900">
                <span>Triangles / Copy:</span>
                <span className="text-blue-400 font-bold">
                  {modelInfo.triangleCount.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                <span>Unique Meshes:</span>
                <span>{modelInfo.meshCount} meshes</span>
              </div>
            </div>

            {/* Reset custom model */}
            {modelInfo.isCustom && (
              <button
                type="button"
                onClick={loadProceduralModel}
                className="w-full bg-slate-950 border border-slate-800 hover:bg-slate-900 text-slate-300 text-xs py-1.5 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-all font-semibold"
              >
                <RotateCcw className="h-3 w-3" />
                Reset to Procedural Model
              </button>
            )}
          </section>
        </aside>

        {/* CENTER / RIGHT SECTION: 3D PORT & LIVE READOUTS */}
        <main className="flex-1 flex flex-col bg-slate-950 p-5 overflow-y-auto select-none gap-5">
          <AnimatePresence mode="wait">
            {activeTab === "visualizer" ? (
              <motion.div
                key="visualizer"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="flex-1 flex flex-col gap-5 min-h-[500px]"
              >
                {/* 3D RENDER WINDOW */}
                <div className="flex-1 relative bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col min-h-[380px]">
                  {/* 3D Scene viewport */}
                  <div className="flex-1 w-full h-full">
                    <SolarScene
                      config={config}
                      extractedMeshes={extractedMeshes}
                      onStatsUpdate={setStats}
                    />
                  </div>

                  {/* Loading overlay */}
                  {modelLoading && (
                    <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3 z-20">
                      <div className="relative w-12 h-12">
                        <div className="absolute inset-0 border-4 border-slate-800 rounded-full"></div>
                        <div className="absolute inset-0 border-4 border-t-amber-500 rounded-full animate-spin"></div>
                      </div>
                      <span className="text-xs text-slate-300 font-semibold uppercase tracking-wider">
                        Parsing & Extracting GLB Sub-Meshes...
                      </span>
                    </div>
                  )}
                </div>

                {/* REAL-TIME PERFORMANCE METRICS HUD (BENTO GRID) */}
                <section className="grid grid-cols-2 md:grid-cols-5 gap-4">
                  {/* Card 1: FPS Counter */}
                  <div className="bg-slate-900 border border-slate-800/80 p-3.5 rounded-2xl flex flex-col gap-1 shadow-md relative overflow-hidden">
                    <div className="flex justify-between items-center text-slate-400 text-[10px] uppercase font-bold tracking-wider">
                      <span>Engine FPS</span>
                      <Gauge className="h-3.5 w-3.5 text-emerald-400" />
                    </div>
                    <div className="flex items-baseline gap-1.5 mt-1">
                      <span
                        className={`text-2xl font-mono font-black ${
                          stats.fps >= 45
                            ? "text-emerald-400"
                            : stats.fps >= 24
                              ? "text-amber-400"
                              : "text-rose-500 animate-pulse"
                        }`}
                      >
                        {stats.fps}
                      </span>
                      <span className="text-xs text-slate-500 font-semibold">
                        fps
                      </span>
                    </div>
                    {/* Tiny gauge indicator */}
                    <div className="w-full bg-slate-800 h-1 rounded-full overflow-hidden mt-1">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          stats.fps >= 45
                            ? "bg-emerald-400"
                            : stats.fps >= 24
                              ? "bg-amber-400"
                              : "bg-rose-500"
                        }`}
                        style={{ width: `${(stats.fps / 60) * 100}%` }}
                      ></div>
                    </div>
                  </div>

                  {/* Card 2: Draw Calls */}
                  <div className="bg-slate-900 border border-slate-800/80 p-3.5 rounded-2xl flex flex-col gap-1 shadow-md">
                    <div className="flex justify-between items-center text-slate-400 text-[10px] uppercase font-bold tracking-wider">
                      <span>WebGL Draws</span>
                      <Layers className="h-3.5 w-3.5 text-blue-400" />
                    </div>
                    <div className="flex items-baseline gap-1 mt-1">
                      <span className="text-2xl font-mono font-black text-blue-400">
                        {stats.drawCalls.toLocaleString()}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-500 truncate mt-1">
                      {config.mode === "instanced"
                        ? "Single GPU Instancing call"
                        : "Linear overhead growth"}
                    </span>
                  </div>

                  {/* Card 3: Total Triangles */}
                  <div className="bg-slate-900 border border-slate-800/80 p-3.5 rounded-2xl flex flex-col gap-1 shadow-md">
                    <div className="flex justify-between items-center text-slate-400 text-[10px] uppercase font-bold tracking-wider">
                      <span>Polygons Drawn</span>
                      <Activity className="h-3.5 w-3.5 text-purple-400" />
                    </div>
                    <div className="flex items-baseline gap-1 mt-1">
                      <span className="text-2xl font-mono font-black text-purple-400">
                        {stats.triangles >= 1000000
                          ? `${(stats.triangles / 1000000).toFixed(2)}M`
                          : stats.triangles.toLocaleString()}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-500 truncate mt-1">
                      {(stats.triangles * 3).toLocaleString()} indices rendered
                    </span>
                  </div>

                  {/* Card 4: Frame Time */}
                  <div className="bg-slate-900 border border-slate-800/80 p-3.5 rounded-2xl flex flex-col gap-1 shadow-md">
                    <div className="flex justify-between items-center text-slate-400 text-[10px] uppercase font-bold tracking-wider">
                      <span>Render Latency</span>
                      <Clock className="h-3.5 w-3.5 text-amber-400" />
                    </div>
                    <div className="flex items-baseline gap-1 mt-1">
                      <span className="text-2xl font-mono font-black text-amber-400">
                        {stats.frameTime}
                      </span>
                      <span className="text-xs text-slate-500 font-semibold">
                        ms
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-500 truncate mt-1">
                      Budget: 16.6ms for 60fps
                    </span>
                  </div>

                  {/* Card 5: Power output simulation */}
                  <div className="bg-slate-900 border border-slate-800/80 p-3.5 rounded-2xl flex flex-col gap-1 shadow-md col-span-2 md:col-span-1">
                    <div className="flex justify-between items-center text-amber-400 text-[10px] uppercase font-bold tracking-wider">
                      <span>Grid Output</span>
                      <Zap className="h-3.5 w-3.5 fill-amber-500/20" />
                    </div>
                    <div className="flex items-baseline gap-1 mt-1">
                      <span className="text-2xl font-mono font-black text-amber-400">
                        {powerMetrics.currentOutput}
                      </span>
                      <span className="text-xs text-slate-500 font-semibold">
                        MW
                      </span>
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                      <span>Cap: {powerMetrics.maxCapacity} MW</span>
                      <span className="font-semibold text-emerald-400">
                        {powerMetrics.efficiency}% eff
                      </span>
                    </div>
                  </div>
                </section>

                {/* ENVIRONMENTAL IMPACT MINIPANEL */}
                <div className="bg-slate-900 border border-slate-800/60 p-4 rounded-3xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                    <div>
                      <h4 className="text-xs font-bold text-slate-200">
                        Environmental SCADA Performance
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        Simulated carbon offset calculations based on actual
                        real-time solar tracking efficiency.
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-4 font-mono">
                    <div className="flex flex-col">
                      <span className="text-[9px] text-slate-500 uppercase tracking-wider">
                        Projected Daily Yield
                      </span>
                      <span className="text-xs font-bold text-slate-200">
                        {powerMetrics.dailyYield} MWh
                      </span>
                    </div>
                    <div className="flex flex-col border-l border-slate-800 pl-4">
                      <span className="text-[9px] text-slate-500 uppercase tracking-wider">
                        Estimated Carbon Avoided
                      </span>
                      <span className="text-xs font-bold text-emerald-400">
                        -{powerMetrics.co2Saved.toLocaleString()} kg/day
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="analytics"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="flex-1 flex flex-col gap-6"
              >
                {/* PERFORMANCE AND COMPARATIVE GRAPHS */}
                <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl shadow-xl flex flex-col gap-4">
                  <div className="flex justify-between items-center border-b border-slate-800 pb-4">
                    <div>
                      <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                        <TrendingUp className="h-5 w-5 text-emerald-400" />
                        GPU Instancing Benchmark Evaluation
                      </h3>
                      <p className="text-xs text-slate-400">
                        Static laboratory results measuring performance across
                        different panel counts.
                      </p>
                    </div>
                  </div>

                  <AnalyticsView />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
