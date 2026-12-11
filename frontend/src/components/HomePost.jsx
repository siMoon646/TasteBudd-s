function HomePost({ post }) {
  return (
    <article className="bg-white rounded-xl shadow-md p-4">

      <div className="flex items-center gap-3 mb-3">
        <div className="w-10 h-10 rounded-full bg-orange-200 flex items-center justify-center">
          {post.username[0]}
        </div>

        <div>
          <h3 className="font-bold">{post.username}</h3>
          <p className="text-gray-500 text-sm">
            {post.location}
          </p>
        </div>
      </div>

      <img
        src={post.image}
        alt={post.food}
        className="w-full rounded-lg object-cover"
      />

      <div className="flex gap-4 mt-3">
        <button>❤️ {post.likes}</button>
        <button>🗨️ {post.comments}</button>
      </div>

      <p className="mt-3">
        <strong>{post.username}</strong> {post.caption}
      </p>

    </article>
  );
}

export default HomePost;