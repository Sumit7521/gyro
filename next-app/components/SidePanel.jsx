export default function SidePanel() {
  return (
    <div id="side-panel">
      <div className="panel-close" id="panel-close">✕</div>
      <div className="panel-section-label">Space Details</div>
      <div className="panel-title" id="panel-title">The Atrium</div>
      <div className="panel-body" id="panel-body">An architectural centrepiece — the atrium unifies the building's vertical circulation while serving as a living gallery. Natural light is modulated through a custom-engineered brise-soleil system.</div>
      <div className="panel-divider"></div>
      <div id="panel-specs"></div>
      <div className="btn-tour" id="btn-schedule">Schedule a Visit →</div>
    </div>
  );
}
