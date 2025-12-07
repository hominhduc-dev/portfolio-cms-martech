import { Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { ArrowRight } from "lucide-react";

const blogPosts = [
  {
    id: 1,
    title: "Building Scalable Email Marketing Systems with n8n",
    excerpt: "Learn how to automate your email marketing workflows and create systems that grow with your business without breaking.",
    category: "Automation",
    featured: true,
  },
  {
    id: 2,
    title: "CRM Integration Best Practices for Growing Businesses",
    excerpt: "Discover the key strategies for integrating your CRM with other business tools for maximum efficiency.",
    category: "CRM",
  },
  {
    id: 3,
    title: "From Marketer to Engineer: My Career Transition Story",
    excerpt: "A personal journey of transitioning from marketing operations to software engineering and what I learned along the way.",
    category: "Career",
  },
  {
    id: 4,
    title: "Essential n8n Workflows Every Business Needs",
    excerpt: "The must-have automation workflows that can save your team hours every week and boost productivity.",
    category: "Automation",
  },
];

const featuredPost = blogPosts.find((post) => post.featured);
const regularPosts = blogPosts.filter((post) => !post.featured);

const Blog = () => {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="pt-32 pb-20">
        <div className="container mx-auto px-6">
          <div className="max-w-3xl mx-auto text-center mb-16">
            <h1 className="font-display text-4xl md:text-5xl font-semibold text-foreground mb-6">
              Guides & <span className="text-primary">Insights</span>
            </h1>
            <p className="text-muted-foreground text-lg">
              Practical guides on email marketing, CRM systems, and automation for growing businesses.
            </p>
          </div>

          {/* Featured Post */}
          {featuredPost && (
            <article className="grid md:grid-cols-2 gap-6 mb-12">
              <div className="aspect-[4/3] rounded-2xl bg-primary/20 flex items-center justify-center overflow-hidden">
                <div className="w-full h-full bg-gradient-to-br from-primary/30 to-primary/10 flex items-center justify-center">
                  <span className="font-display text-4xl text-primary/60">MS</span>
                </div>
              </div>
              <div className="flex flex-col justify-center">
                <span className="text-xs font-semibold tracking-wider uppercase text-primary mb-3">
                  {featuredPost.category}
                </span>
                <h2 className="font-display text-2xl md:text-3xl font-semibold text-foreground mb-4 hover:text-primary transition-colors">
                  <Link to={`/blog/${featuredPost.id}`}>
                    {featuredPost.title}
                  </Link>
                </h2>
                <p className="text-muted-foreground mb-6">
                  {featuredPost.excerpt}
                </p>
                <Link
                  to={`/blog/${featuredPost.id}`}
                  className="inline-flex items-center gap-2 text-primary hover:gap-3 transition-all text-sm font-medium"
                >
                  Read More
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </article>
          )}

          {/* Regular Posts Grid */}
          <div className="grid md:grid-cols-3 gap-6">
            {regularPosts.map((post) => (
              <article key={post.id} className="group">
                <div className="aspect-[4/3] rounded-xl bg-primary/20 mb-4 overflow-hidden">
                  <div className="w-full h-full bg-gradient-to-br from-primary/30 to-primary/10 flex items-center justify-center group-hover:scale-105 transition-transform duration-300">
                    <span className="font-display text-2xl text-primary/60">MS</span>
                  </div>
                </div>
                <span className="text-xs font-semibold tracking-wider uppercase text-primary mb-2 block">
                  {post.category}
                </span>
                <h3 className="font-display text-lg font-semibold text-foreground mb-2 group-hover:text-primary transition-colors">
                  <Link to={`/blog/${post.id}`}>
                    {post.title}
                  </Link>
                </h3>
                <p className="text-muted-foreground text-sm line-clamp-3">
                  {post.excerpt}
                </p>
              </article>
            ))}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Blog;
