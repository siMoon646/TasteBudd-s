
import { Link } from "react-router-dom";

function Home() {
  return (
    <main>
      <div className="flex items-center min-h-[100px] px-6 gap-6">
        <h1 className="text-[#f5f7dc] text-4xl font-bold">
          Tastebudd's
        </h1>

        <input
          type="text"
          placeholder="Search"
          className="border rounded-lg px-4 py-2 w-150 bg-[#f5f7dc]"
        />

        <div className="flex items-center gap-3 ml-auto">
        <button className="w-12 h-12 rounded-full bg-[#f5f7dc] hover:bg-[#e5e8c8]">
        </button>

        <button className="w-12 h-12 rounded-full bg-[#f5f7dc] hover:bg-[#e5e8c8]">
        </button>
      </div>
      </div>
      
      <div className="flex">
        <section className="components flex flex-col gap-6 px-18 py-10 bg-[#f5f7dc]">
          <button>Homepage</button>
          <button>Messages</button>
          <button>Notifications</button>
          <button>Saved</button>
          <button>Settings</button>
        </section>
      </div>
    </main>
  );
}

export default Home;
