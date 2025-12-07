import { Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Calendar, Clock, ArrowRight } from "lucide-react";

const blogPosts = [
  {
    id: 1,
    title: "Building Scalable Email Marketing Systems with n8n",
    excerpt: "Learn how to automate your email marketing workflows and create systems that grow with your business.",
    date: "2024-01-15",
    readTime: "8 min read",
    category: "Automation",
  },
  {
    id: 2,
    title: "CRM Integration Best Practices for Growing Businesses",
    excerpt: "Discover the key strategies for integrating your CRM with other business tools for maximum efficiency.",
    date: "2024-01-10",
    readTime: "6 min read",
    category: "CRM",
  },
  {
    id: 3,
    title: "From Marketer to Engineer: My Career Transition Story",
    excerpt: "A personal journey of transitioning from marketing operations to software engineering.",
    date: "2024-01-05",
    readTime: "10 min read",
    category: "Career",
  },
  {
    id: 4,
    title: "Essential n8n Workflows Every Business Needs",
    excerpt: "The must-have automation workflows that can save your team hours every week.",
    date: "2023-12-28",
    readTime: "7 min read",
    category: "Automation",
  },
];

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

          <div className="grid gap-8 max-w-4xl mx-auto">
            {blogPosts.map((post) => (
              <article
                key={post.id}
                className="group p-6 md:p-8 rounded-2xl border border-border/50 bg-card/30 hover:bg-card/50 hover:border-primary/30 transition-all duration-300"
              >
                <div className="flex items-center gap-4 mb-4">
                  <span className="text-xs font-medium px-3 py-1 rounded-full bg-primary/10 text-primary">
                    {post.category}
                  </span>
                  <div className="flex items-center gap-4 text-muted-foreground text-sm">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      {new Date(post.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      {post.readTime}
                    </span>
                  </div>
                </div>

                <h2 className="font-display text-xl md:text-2xl font-semibold text-foreground mb-3 group-hover:text-primary transition-colors">
                  {post.title}
                </h2>
                <p className="text-muted-foreground mb-4">
                  {post.excerpt}
                </p>

                <Link
                  to={`/blog/${post.id}`}
                  className="inline-flex items-center gap-2 text-primary hover:gap-3 transition-all text-sm font-medium"
                >
                  Read More
                  <ArrowRight className="w-4 h-4" />
                </Link>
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
