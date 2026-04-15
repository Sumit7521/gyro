"use client";

import { useEffect, useRef } from "react";
import { ROOMS } from "../data/rooms";
import { initEngine } from "../lib/threeEngine";

import Cursor from "../components/Cursor";
import Loader from "../components/Loader";
import Header from "../components/Header";
import RoomInfo from "../components/RoomInfo";
import RoomNav from "../components/RoomNav";
import SidePanel from "../components/SidePanel";

export default function Home() {
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    const cleanup = initEngine(ROOMS);
    return () => {
      if (cleanup) cleanup();
      initialized.current = false;
    };
  }, []);

  return (
    <>
      <Cursor />
      <Loader />
      
      <canvas id="three-canvas"></canvas>
      
      <div id="vignette"></div>
      <div id="crosshair"></div>
      <div id="transition-overlay"></div>

      <div id="ui">
        <Header />
        
        {/* Dynamic target for vanilla hotspots */}
        <div id="ui-interactive"></div>

        <div id="tooltip">
          <div className="tooltip-accent-line"></div>
          <div id="tooltip-title">Feature</div>
          <div id="tooltip-text">Description of this architectural detail.</div>
        </div>

        <div id="bottom-bar">
          <RoomInfo />
          <RoomNav />
        </div>

        <div id="controls-hint">
          <div className="hint-item"><span className="hint-icon">⟵⟶</span> Drag to look</div>
          <div className="hint-sep"></div>
          <div className="hint-item"><span className="hint-icon">◎</span> Click markers</div>
          <div className="hint-sep"></div>
          <div className="hint-item"><span className="hint-icon">⊕</span> Scroll to zoom</div>
        </div>

        <SidePanel />

        <div id="zoom-controls">
          <div className="zoom-btn" id="gyro-btn" onClick={() => window.toggleGyroscope && window.toggleGyroscope()} title="Toggle Gyroscope">⏣</div>
          <div className="zoom-btn" id="zoom-in">+</div>
          <div className="zoom-btn" id="zoom-out">−</div>
        </div>
      </div>
    </>
  );
}
