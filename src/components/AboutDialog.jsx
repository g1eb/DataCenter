// Reporting on real proposals and the pushback to them. Add to this list as
// plans become public; every entry should be a source a reader can check.
const READING = [
  { title: "Big Tech's fast-expanding plans for data centers are running into stiff community opposition", source: 'Associated Press, January 2026', url: 'https://fortune.com/2026/01/03/data-centers-town-halls-angry-citizens-affordability-zoning-utility/' },
  { title: 'Communities call for transparency in AI data center deals', source: 'TechTarget', url: 'https://www.techtarget.com/news/Communities-call-for-transparency-in-AI-data-center-deals' },
  { title: 'How local governments are responding to data center proposals', source: 'Fortune, June 2026', url: 'https://fortune.com/2026/06/21/data-center-backlash-harvard-study-zoning-local-pushback/' },
  { title: 'A taxonomy of American data center opposition: the neighbors', source: 'Data Center Dynamics', url: 'https://datacenterdynamics.com/en/analysis/a-taxonomy-of-american-data-center-opposition-the-neighbors' },
];

export default function AboutDialog({ onClose }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog dialog-wide" role="dialog" aria-modal="true" aria-labelledby="about-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="about-title">About Data Center Tycoon</h2>
        <p>
          This is satire. You play the executive, the map is your real neighborhood, and the game pays you
          most for building on open land right next to where people live. The panel on the right keeps the
          score the balance sheet leaves out.
        </p>
        <p>
          <strong>Nothing you build here is a real proposal.</strong> The game is a what-if for any US zip
          code. The real proposals are decided at planning and zoning meetings, often before most neighbors
          have heard of them, which is the reason this exists: to make the trade visible while there is
          still time to show up and comment.
        </p>
        <h3>Read about the real ones</h3>
        <ul className="reading">
          {READING.map((r) => (
            <li key={r.url}>
              <a href={r.url} target="_blank" rel="noreferrer">{r.title}</a>
              <span>{r.source}</span>
            </li>
          ))}
        </ul>
        <p className="fine">
          Land use comes from OpenStreetMap through OpenFreeMap and OpenMapTiles. Population is the US Census
          Bureau's American Community Survey estimate for the zip code. Water, power, wildlife and resident
          figures are rough illustrations scaled from public ballparks, not measurements of any facility.
          No cookies, accounts or analytics.
        </p>
        <button className="btn-primary" onClick={onClose}>Back to the boardroom</button>
      </div>
    </div>
  );
}
