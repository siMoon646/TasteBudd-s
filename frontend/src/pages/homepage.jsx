
import HomePost from "../components/HomePost";

function Home() {
  const posts = [
    {
      id: 1,
      username: "Emily",
      location: "Brooklyn, NY",
      food: "Scallion Pancakes",
      caption: "Made some homemade scallion pancakes today!",
      image: "your-image-url",
      likes: 124,
      comments: 18
    },
    {
      id: 2,
      username: "Vanna",
      location: "Brooklyn, NY",
      food: "Scallion Pancakes",
      caption: "Made some homemade scallion pancakes today!",
      image: "your-image-url",
      likes: 124,
      comments: 1
    },
    {
      id: 3,
      username: "Simon",
      location: "Brooklyn, NY",
      food: "Scallion Pancakes",
      caption: "Made some homemade scallion pancakes today!",
      image: "your-image-url",
      likes: 124,
      comments: 18
    }
  ];

  return (
    <main className="min-h-screen bg-[#e65f5c]">

      <header className="fixed top-0 left-0 w-full h-28 z-50 bg-[#e65f5c] px-8">

        <div className="flex items-center justify-between h-full gap-8">

          <h1 className="text-[#f5f7dc] text-4xl font-bold shrink-0">
            Tastebudd's
          </h1>

          <div className="flex items-center gap-3 flex-1 max-w-[1050px]">

            <input
              type="text"
              placeholder="Search"
              className="border border-black rounded-xl px-6 py-4 flex-1 min-w-0 bg-[#f5f7dc]"
            />

            <button className="w-12 h-12 shrink-0 rounded-full bg-[#f5f7dc] hover:bg-[#e5e8c8]">⧉
            </button>

            <button className="w-12 h-12 shrink-0 rounded-full bg-[#f5f7dc] hover:bg-[#e5e8c8]">
            </button>

          </div>

        </div>
      </header>

      <section className="fixed left-0 top-28 bottom-0 w-64 bg-[#f5f7dc] text-[#c69355] flex flex-col items-center gap-10 py-10 z-40">

        <button>Homepage</button>
        <button>Messages</button>
        <button>Notifications</button>
        <button>Saved</button>
        <button>Settings</button>

      </section>

      <div className="ml-64 pt-36 px-8 pb-8">

        <section className="max-w-5xl mx-auto space-y-6">

          {posts.map((post) => (
            <HomePost key={post.id} post={post} />
          ))}

        </section>

      </div>

    </main>
  );
}

export default Home;
