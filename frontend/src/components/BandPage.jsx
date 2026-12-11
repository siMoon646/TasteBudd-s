// Tomato band with a big cream title, then a cream sheet with rounded top
// corners that rises over it once on load. Used inside AppShell.
// Band and sheet share one centered column, so the title lines up with the
// content under it. `overlap` leaves room for something (the profile avatar)
// that sits across the sheet's top edge.
const column = "mx-auto w-full max-w-[77.5rem]";

function BandPage({ band, overlap = false, children }) {
  return (
    <>
      <header className={`px-6 pt-8 sm:px-10 md:pt-12 ${overlap ? "pb-24 sm:pb-28" : "pb-14 sm:pb-16"}`}>
        <div className={column}>{band}</div>
      </header>
      <div className="sheet-rise flex-1 rounded-t-[2.5rem] bg-cream px-6 pb-28 sm:rounded-t-[3.5rem] sm:px-10 md:pb-24">
        <div className={column}>{children}</div>
      </div>
    </>
  );
}

export default BandPage;
