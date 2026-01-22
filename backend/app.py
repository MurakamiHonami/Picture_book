import os
import json
import requests
import numpy as np
import google.generativeai as genai
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import Column, Integer, String, Text, ForeignKey
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.decomposition import PCA
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)
CORS(app)

# データベース設定
app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///ehon.db"
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
db = SQLAlchemy(app)

# APIキー
GOOGLE_BOOKS_API_KEY = os.getenv("GOOGLE_BOOKS_API_KEY")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
genai.configure(api_key=GEMINI_API_KEY)

# データベースモデル
class User(db.Model):
    id = Column(Integer, primary_key=True)
    name = Column(String(50), default="Guest")
    preference_vector_json = Column(Text, nullable=True)

    def set_vector(self, vector):
        self.preference_vector_json = json.dumps(vector.tolist())

    def get_vector(self):
        if not self.preference_vector_json:
            return None
        return np.array(json.loads(self.preference_vector_json))

class Book(db.Model):
    id = Column(String(50), primary_key=True)
    title = Column(String(200))
    description = Column(Text)
    cover = Column(String(500))
    vector_json = Column(Text)

    def set_vector(self, vector):
        self.vector_json = json.dumps(vector.tolist())
    
    def get_vector(self):
        if not self.vector_json:
            return None
        return np.array(json.loads(self.vector_json))
    
class Feedback(db.Model):
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("user.id"))
    book_id = Column(String(50), ForeignKey("book.id"))
    rating = Column(Integer)

def get_embedding(text):
    try:
        clean_text = text.replace("\n", " ")
        result = genai.embed_content(
            model="models/text-embedding-004",
            content=clean_text,
            task_type="retrieval_document"
        )
        return np.array(result["embedding"])
    except Exception as e:
        print(f"Embedding Error: {e}")
        return np.zeros(768)

# APIエンドポイント

@app.route("/api/login", methods=["POST"])
def login():
    data = request.json
    username = data.get("username")

    if not username:
        return jsonify({"error": "Username is required"}), 400
    
    user = User.query.filter_by(name=username).first()

    if not user:
        user = User(name=username)
        db.session.add(user)
        db.session.commit()

    return jsonify({
        "user_id": user.id,
        "name": user.name,
        "is_initialized": user.preference_vector_json is not None
    })
    
@app.route("/api/init", methods=["POST"])
def init_user():
    data = request.json
    keywords = data.get("keywords", ["絵本"])
    search_keywords = keywords + ["絵本"]
    search_query = " ".join(search_keywords)

    user_id = data.get("user_id")
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404

    # リセット処理
    try:
        db.session.query(Feedback).delete()
        db.session.query(Book).delete()
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        print(f"DB Clear Error: {e}")

    print(f"Searching Google Books for: {search_query} with subject:juvenile_fiction")
    
    url = "https://www.googleapis.com/books/v1/volumes"
    params = {
        "q": f"{search_query} subject:juvenile_fiction",
        "langRestrict": "ja",
        "maxResults": 40,
        "orderBy": "relevance",
        "key": GOOGLE_BOOKS_API_KEY
    }

    try:
        res = requests.get(url, params=params).json()

        count = 0
        if "items" in res:
            for item in res["items"]:
                b_id = item["id"]
                info = item.get("volumeInfo", {})
                
                page_count = info.get("pageCount", 0)
                if page_count > 100: 
                    continue

                title = info.get("title", "No title")
                description = info.get("description", title)
                cover = info.get("imageLinks", {}).get("thumbnail", "")

                # 2. 表紙画像がない本は除外
                if not cover: 
                    continue

                vector = get_embedding(f"{title} {description}")

                new_book = Book(id=b_id, title=title, description=description, cover=cover)
                new_book.set_vector(vector)
                db.session.add(new_book)
                count += 1
            
            db.session.commit()
            print(f"Added {count} picture books.")
    except Exception as e:
        print(f"Google Books API Error: {e}")
    
    initial_vector = get_embedding(search_query)
    user.set_vector(initial_vector)
    db.session.commit()

    return jsonify({"status": "ready"})

@app.route("/api/recommend", methods=["GET"])
def recommend():
    user_id = request.args.get("user_id")
    user = db.session.get(User, user_id)

    if not user or user.get_vector() is None:
        return jsonify([])

    user_vec = user.get_vector().reshape(1, -1)
    books = Book.query.all()
    results = []

    for book in books:
        book_vec = book.get_vector().reshape(1, -1)
        score = cosine_similarity(user_vec, book_vec)[0][0]

        results.append({
            "id": book.id,
            "title": book.title,
            "desc": book.description,
            "cover": book.cover,
            "score": float(score)
        })

    results.sort(key=lambda x: x["score"], reverse=True)
    return jsonify(results[:3])

@app.route("/api/feedback", methods=["POST"])
def feedback():
    data = request.json
    user_id = data.get("user_id")
    book_id = data.get("book_id")
    rating = float(data.get("rating", 3))

    user = db.session.get(User, user_id)
    book = db.session.get(Book, book_id)

    if not user or not book:
        return jsonify({"error": "Not found"}), 404
    
    fb = Feedback(user_id=user.id, book_id=book.id, rating=rating)
    db.session.add(fb)

    weight = (rating - 3) / 2.0
    learning_rate = 0.25
    
    current_vec = user.get_vector()
    target_vec = book.get_vector()

    direction = target_vec - current_vec
    new_vec = current_vec + (direction * weight * learning_rate)

    user.set_vector(new_vec)
    db.session.commit()

    return jsonify({"status": "updated", "message": "Preference updated"})

@app.route("/api/map", methods=["GET"])
def map_data():
    user_id = request.args.get("user_id")
    user = db.session.get(User, user_id)

    if not user or user.get_vector() is None:
        return jsonify({"error": "Not initialized"}), 400
    
    books = Book.query.all()
    
    if not books:
        return jsonify([])
    
    vectors = [b.get_vector() for b in books]
    vectors.append(user.get_vector())

    # PCAのエラー回避
    if len(vectors) < 2:
        return jsonify([])
    
    pca = PCA(n_components=2)
    reduced = pca.fit_transform(vectors)

    response = []

    for i, book in enumerate(books):
        response.append({
            "type": "book",
            "id": book.id,
            "title": book.title,
            "cover": book.cover,
            "x": float(reduced[i][0]),
            "y": float(reduced[i][1])
        })

    user_pos = reduced[-1]
    response.append({
        "type": "user",
        "id": "me",
        "title": "現在のあなた",
        "x": float(user_pos[0]),
        "y": float(user_pos[1])
    })

    return jsonify(response)
    
if __name__ == "__main__":
    with app.app_context():
        db.create_all()
    app.run(debug=True, port=5000)