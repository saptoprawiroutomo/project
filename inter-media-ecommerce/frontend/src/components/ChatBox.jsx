import React, { useState, useEffect, useRef } from 'react';
// import axios from 'axios'; // Gunakan axios untuk fetch data

const ChatBox = ({ receiverId, receiverName, currentUserId }) => {
    // Mock Data Chat Awal
    const [messages, setMessages] = useState([
        { _id: 1, sender: receiverId, message: `Halo, ada yang bisa saya bantu mengenai produk ini?` },
    ]);
    const [newMessage, setNewMessage] = useState('');
    const messagesEndRef = useRef(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
        // Disini bisa pasang interval/polling untuk cek pesan baru dari backend
        // const interval = setInterval(fetchMessages, 3000);
        // return () => clearInterval(interval);
    }, [messages]);

    const handleSend = (e) => {
        e.preventDefault();
        if (!newMessage.trim()) return;

        // Optimistic UI Update
        const msg = {
            _id: Date.now(),
            sender: currentUserId,
            message: newMessage
        };
        setMessages([...messages, msg]);
        setNewMessage('');

        // Panggil API sendMessage ke Backend disini
        // axios.post('/api/chat', { receiverId, message: newMessage })
    };

    return (
        <div className="bg-white border border-gray-200 rounded-lg shadow-lg flex flex-col h-[400px] max-w-md">
            {/* Header */}
            <div className="bg-primary text-white p-4 rounded-t-lg flex justify-between items-center">
                <div className="font-bold flex items-center">
                    <div className="w-2 h-2 bg-green-400 rounded-full mr-2"></div>
                    {receiverName}
                </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
                {messages.map((msg) => (
                    <div key={msg._id} className={`flex ${msg.sender === currentUserId? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[80%] rounded-lg px-4 py-2 text-sm shadow-sm ${
                            msg.sender === currentUserId 
                               ? 'bg-secondary text-white rounded-br-none' 
                                : 'bg-white text-dark border border-gray-200 rounded-bl-none'
                        }`}>
                            {msg.message}
                        </div>
                    </div>
                ))}
                <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <form onSubmit={handleSend} className="p-3 border-t border-gray-200 bg-white rounded-b-lg flex gap-2">
                <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Tulis pesan..."
                    className="flex-1 border border-gray-300 rounded-full px-4 py-2 focus:outline-none focus:border-primary text-sm"
                />
                <button 
                    type="submit"
                    className="bg-primary text-white p-2 rounded-full hover:bg-red-700 transition"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
                    </svg>
                </button>
            </form>
        </div>
    );
};

export default ChatBox;