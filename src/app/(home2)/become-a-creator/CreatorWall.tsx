// Three columns of creator portraits drifting past each other, beside the hero copy.
const PEOPLE = [1, 2, 3, 4, 5, 6, 7].map((n) => `/home2/people-${n}.jpg`);
const SHAPES = ["is-a", "is-b", "is-c", "is-d"];
const COLUMNS = [
  [0, 3, 6, 2],
  [4, 1, 5, 0],
  [5, 2, 1, 4],
];

export function CreatorWall() {
  return (
    <div className="et-cw" aria-hidden="true">
      {COLUMNS.map((col, c) => (
        <div key={c} className={`et-cw-col is-${c}`}>
          <div className="et-cw-track">
            {[0, 1].map((copy) =>
              col.map((p, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={`${copy}-${i}`} src={PEOPLE[p]} alt="" width={576} height={720} loading="lazy" draggable={false} className={SHAPES[(i + c) % SHAPES.length]} />
              )),
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
