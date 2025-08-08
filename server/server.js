require('dotenv').config();
const express = require("express");
const cors = require("cors");
const Parser = require("rss-parser");
const axios = require("axios");
const cheerio = require("cheerio");
const { Readability } = require('@mozilla/readability');
const { JSDOM } = require('jsdom');
const natural = require('natural');
const { v4: uuidv4 } = require('uuid');
const { OpenAI } = require("openai");

const app = express();
const parser = new Parser();
app.use(cors());
const PORT = process.env.PORT || 5000;

// Initialize OpenAI
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// News sources
const sources = {
  toi: "https://timesofindia.indiatimes.com/rssfeedstopstories.cms",
  ht: "https://www.hindustantimes.com/rss/topnews/rssfeed.xml",
  express: "https://indianexpress.com/feed/",
  hindu: "https://www.thehindu.com/news/national/feeder/default.rss"
};

// Enhanced news endpoint
app.get("/enhanced-news/:source", async (req, res) => {
  const source = req.params.source;
  const feedURL = sources[source];
  
  if (!feedURL) return res.status(400).send("Invalid source");

  try {
    const feed = await parser.parseURL(feedURL);
    const articles = await Promise.all(
      feed.items.slice(0, 5).map(async (item) => {
        try {
          // Fetch full article to get better content
          const { data } = await axios.get(item.link, { timeout: 5000 });
          const dom = new JSDOM(data, { url: item.link });
          const reader = new Readability(dom.window.document);
          const article = reader.parse();
          
          // Extract main image
          let image = extractImage(data);
          if (!image && article) {
            const $ = cheerio.load(article.content);
            image = $('img').first().attr('src');
          }

          // Generate summary if no OpenAI available
          let summary = "";
          if (article && article.textContent) {
            const sentenceTokenizer = new natural.SentenceTokenizer();
            const sentences = sentenceTokenizer.tokenize(article.textContent);
            summary = sentences.slice(0, 3).join(" ");
          }

          return {
            id: uuidv4(),
            source: source,
            title: item.title,
            link: item.link,
            pubDate: item.pubDate || new Date().toISOString(),
            category: item.categories?.[0] || "General",
            image: image || getDefaultImageForCategory(item.categories?.[0]),
            content: article?.textContent || item.contentSnippet || "",
            summary: summary
          };
        } catch (err) {
          console.error(`Error processing article ${item.link}:`, err);
          return null;
        }
      })
    );

    res.json(articles.filter(article => article !== null));
  } catch (err) {
    console.error("News fetch error:", err);
    res.status(500).send("Failed to fetch news");
  }
});

// Extract image from content
function extractImage(html) {
  if (!html) return null;
  
  try {
    const $ = cheerio.load(html);
    let img = $('meta[property="og:image"]').attr('content') || 
               $('meta[name="twitter:image"]').attr('content') ||
               $('img').first().attr('src');
    
    // Additional fallbacks
    if (!img) {
      const imgRegex = /<img[^>]+src="([^">]+)"/g;
      const matches = imgRegex.exec(html);
      img = matches ? matches[1] : null;
    }
    
    // Validate URL
    if (img && !img.startsWith('http')) {
      // Handle relative URLs
      if (img.startsWith('//')) {
        img = 'https:' + img;
      } else {
        img = null;
      }
    }
    
    return img;
  } catch (err) {
    return null;
  }
}

// Get default image based on category
function getDefaultImageForCategory(category) {
  const categories = {
    'Tech': 'https://source.unsplash.com/random/600x400/?technology',
    'Politics': 'https://source.unsplash.com/random/600x400/?politics',
    'Sports': 'https://source.unsplash.com/random/600x400/?sports',
    'Education': 'https://source.unsplash.com/random/600x400/?education',
    'World': 'https://source.unsplash.com/random/600x400/?world',
    'Business': 'https://source.unsplash.com/random/600x400/?business'
  };
  return categories[category] || 'https://source.unsplash.com/random/600x400/?news';
}

// Summary Endpoint (via OpenAI)
app.get("/summarize", async (req, res) => {
  const { url } = req.query;
  if (!url || !isValidUrl(url)) return res.status(400).send("Invalid URL");

  try {
    // First try to get clean article content
    const { data } = await axios.get(url, { timeout: 5000 });
    const dom = new JSDOM(data, { url });
    const reader = new Readability(dom.window.document);
    const article = reader.parse();
    
    const fullText = article?.textContent || data.slice(0, 2000);

    if (!fullText) {
      return res.status(500).send("No content to summarize");
    }

    const completion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        { 
          role: "system", 
          content: "You are a helpful news assistant. Summarize the following article in 3-4 concise bullet points. Focus on key facts and main ideas." 
        },
        { role: "user", content: fullText }
      ],
    });

    res.json({ summary: completion.choices[0].message.content });
  } catch (err) {
    console.error("Summary error:", err.message);
    res.status(500).send("Failed to summarize");
  }
});

// Validate URL
function isValidUrl(string) {
  try {
    new URL(string);
    return true;
  } catch (_) {
    return false;
  }
}

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).send('Something broke!');
});

app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));