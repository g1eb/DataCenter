// Reporting on real proposals and the pushback to them. Add to this list as
// plans become public; every entry should be a source a reader can check.
const READING = [
  { title: 'Groundbroken: a map of US data centers that are planned or under construction', source: 'Groundbroken (beta), each site listed with its permits, filings, news and satellite images', url: 'https://groundbroken.com/' },
  { title: "Big Tech's fast-expanding plans for data centers are running into stiff community opposition", source: 'Associated Press, January 2026', url: 'https://fortune.com/2026/01/03/data-centers-town-halls-angry-citizens-affordability-zoning-utility/' },
  { title: 'Communities call for transparency in AI data center deals', source: 'TechTarget', url: 'https://www.techtarget.com/news/Communities-call-for-transparency-in-AI-data-center-deals' },
  { title: 'How local governments are responding to data center proposals', source: 'Fortune, June 2026', url: 'https://fortune.com/2026/06/21/data-center-backlash-harvard-study-zoning-local-pushback/' },
  { title: 'A taxonomy of American data center opposition: the neighbors', source: 'Data Center Dynamics', url: 'https://datacenterdynamics.com/en/analysis/a-taxonomy-of-american-data-center-opposition-the-neighbors' },
];

// Where each figure in the consequences panel comes from.
const SOURCES = [
  {
    what: 'Residents and homes',
    how: 'The estimate for the zip code area you entered: total population and total households.',
    source: 'US Census Bureau, American Community Survey 5-year estimates',
    url: 'https://www.census.gov/data/developers/data-sets/acs-5year.html',
  },
  {
    what: 'Water for cooling',
    how: 'About 11,400 gallons a day for every megawatt: the average US data center used 1.8 litres of water per kilowatt-hour. Evaporative cooling can use several times that, and closed-loop liquid cooling far less.',
    source: 'Lawrence Berkeley National Laboratory, 2016, as reported by Data Center Dynamics',
    url: 'https://www.datacenterdynamics.com/en/opinions-data-center-dcd-industry-views-comment/an-industry-in-transition-1-data-center-water-use/',
  },
  {
    what: 'Water a home uses',
    how: '300 gallons a day. The average American family uses a little more than that.',
    source: 'US Environmental Protection Agency, WaterSense',
    url: 'https://www.epa.gov/watersense/how-we-use-water',
  },
  {
    what: 'Power a home uses',
    how: 'One megawatt drawn all year is what about 812 homes buy: the average residential customer bought 10,791 kWh in 2022. This assumes a facility runs at full power around the clock.',
    source: 'US Energy Information Administration',
    url: 'https://www.eia.gov/tools/faqs/faq.php?id=97&t=3',
  },
];

export default function AboutDialog({ onClose }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog dialog-wide" role="dialog" aria-modal="true" aria-labelledby="about-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="about-title">About to Build a Data Center</h2>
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
        <h3>Where the numbers come from</h3>
        <ul className="reading">
          {SOURCES.map((s) => (
            <li key={s.what}>
              <strong>{s.what}</strong>
              <span className="how">{s.how}</span>
              <a href={s.url} target="_blank" rel="noreferrer">{s.source}</a>
            </li>
          ))}
        </ul>
        <p>
          These are national averages applied to every facility, so a real one could use much more or much
          less. <strong>Wildlife displaced and neighbors gone are not measurements at all:</strong> they are
          made up for the game, scaled by the size of the facility, the kind of land and how close it is
          to homes.
        </p>
        <p className="fine">
          The map and the land it shows come from OpenStreetMap, through OpenFreeMap and OpenMapTiles.
          No cookies, accounts or analytics.
        </p>
        <button className="btn-primary" onClick={onClose}>Back to the boardroom</button>
      </div>
    </div>
  );
}
