import { Link } from "react-router-dom";

// Shared shell for login and signup: tomato wordmark half, cream form half

function AuthLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-tomato font-sans text-ink lg:grid lg:grid-cols-2">
      <div className="px-6 pt-6 pb-16 text-cream sm:px-10 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:justify-end lg:pb-12">
        {/* "Budd's" is the longer line: about 4.9em wide in Shrikhand, so fit that to the half */}
        <Link
          to="/"
          aria-label="TasteBudd's home"
          className="block rounded-md font-display text-4xl leading-[1.05] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-cream lg:text-[clamp(4rem,calc((50vw-6rem)/5),9.5rem)]"
        >
          Taste<br className="hidden lg:block" />Budd&rsquo;s
        </Link>
      </div>

      {/* The same cream sheet as the app pages, rising over the tomato */}
      <main className="sheet-rise flex flex-1 items-start rounded-t-[2.5rem] bg-cream px-6 pt-12 pb-16 sm:rounded-t-[3.5rem] sm:px-10 lg:items-center lg:rounded-tr-none lg:rounded-l-[3.5rem] lg:px-16">
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}

export default AuthLayout;
