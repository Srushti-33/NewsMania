# NewsMania

A news dashboard that brings headlines from four newspapers into one place.

## Features
- News from Times of India, Hindustan Times, Indian Express and The Hindu
- Filter by source or category (Politics, Sports, Education, Tech, World)
- AI summary of an article in bullet points
- Listen to news with text-to-speech (adjustable voice, speed and pitch)
- Auto refresh every 5 minutes, plus manual refresh

## Tech Stack
- **Frontend:** HTML, CSS, JavaScript, Bootstrap 5
- **Backend:** Node.js, Express
- **Libraries:** rss-parser, Readability, jsdom, natural, OpenAI API

## Getting Started

1. Clone the repository
   ```bash
   git clone https://github.com/Srushti-33/NewsMania.git
   cd NewsMania/server
   ```
2. Install dependencies
   ```bash
   npm install
   ```
3. Create a `.env` file in the `server` folder (needed for AI summaries)
   ```
   OPENAI_API_KEY=your_api_key_here
   ```
4. Start the server (runs on port 5000)
   ```bash
   npm start
   ```
5. Open `client/index.html` in your browser.

## Team
This was built as a team project by:
- [Member 1](https://github.com/username1)
- [Member 2](https://github.com/username2)
- [Member 3](https://github.com/username3)
