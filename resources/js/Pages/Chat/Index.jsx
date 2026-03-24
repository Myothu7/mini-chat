import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, usePage } from '@inertiajs/react';
import { useState, useEffect, useRef } from 'react';
import axios from 'axios';

export default function Index({ auth, users }) {
    const [conversations, setConversations] = useState([]);
    const [activeConversation, setActiveConversation] = useState(null);
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');
    const [onlineUsers, setOnlineUsers] = useState([]);
    const messagesEndRef = useRef(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        fetchConversations();

        // Track online users
        window.Echo.join('online')
            .here((users) => {
                setOnlineUsers(users);
            })
            .joining((user) => {
                setOnlineUsers((prev) => [...prev, user]);
            })
            .leaving((user) => {
                setOnlineUsers((prev) => prev.filter(u => u.id !== user.id));
            });

        return () => {
            window.Echo.leave('online');
        };
    }, []);

    useEffect(() => {
        // Listen for all messages on user's private channel for sidebar updates
        const userChannel = window.Echo.private(`App.Models.User.${auth.user.id}`)
            .listen('.MessageSent', (e) => {
                updateConversationLastMessage(e.message.conversation_id, e.message.body);
                
                // If it's the active conversation and NOT from the sender (since they added it manually)
                if (activeConversation?.id === e.message.conversation_id && e.message.user.id !== auth.user.id) {
                    setMessages((prev) => {
                        if (prev.find(m => m.id === e.message.id)) return prev;
                        return [...prev, e.message];
                    });
                }
            });

        return () => {
            window.Echo.leave(`App.Models.User.${auth.user.id}`);
        };
    }, [activeConversation, auth.user.id]);

    useEffect(() => {
        if (activeConversation) {
            fetchMessages(activeConversation.id);

            // Listen for new messages specifically for this conversation
            const channel = window.Echo.private(`chat.${activeConversation.id}`)
                .listen('.MessageSent', (e) => {
                    // Only add if not from current user (they add it locally)
                    if (e.message.user.id !== auth.user.id) {
                        setMessages((prev) => {
                            if (prev.find(m => m.id === e.message.id)) return prev;
                            return [...prev, e.message];
                        });
                        updateConversationLastMessage(activeConversation.id, e.message.body);
                    }
                });

            return () => {
                window.Echo.leave(`chat.${activeConversation.id}`);
            };
        }
    }, [activeConversation]);

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const fetchConversations = async () => {
        const response = await axios.get(route('chat.conversations'));
        setConversations(response.data.data);
    };

    const fetchMessages = async (conversationId) => {
        const response = await axios.get(route('chat.messages', conversationId));
        setMessages(response.data.data);
    };

    const sendMessage = async (e) => {
        e.preventDefault();
        if (!newMessage.trim() || !activeConversation) return;

        const response = await axios.post(route('chat.send', activeConversation.id), {
            body: newMessage
        });

        setMessages((prev) => [...prev, response.data.data]);
        updateConversationLastMessage(activeConversation.id, newMessage);
        setNewMessage('');
    };

    const updateConversationLastMessage = (id, body) => {
        setConversations(prev => {
            const exists = prev.find(conv => conv.id === id);
            if (!exists) {
                // If it's a new conversation, refresh the list
                fetchConversations();
                return prev;
            }
            return prev.map(conv => 
                conv.id === id ? { ...conv, last_message: body } : conv
            );
        });
    };

    const startConversation = async (userId) => {
        const response = await axios.post(route('chat.create'), { user_id: userId });
        const newConv = response.data.data;
        if (!conversations.find(c => c.id === newConv.id)) {
            setConversations([newConv, ...conversations]);
        }
        setActiveConversation(newConv);
    };

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={<h2 className="font-semibold text-xl text-gray-800 leading-tight">Mini Chat</h2>}
        >
            <Head title="Chat" />

            <div className="py-12">
                <div className="max-w-7xl mx-auto sm:px-6 lg:px-8">
                    <div className="bg-white overflow-hidden shadow-sm sm:rounded-lg flex h-[600px]">
                        {/* Sidebar */}
                        <div className="w-1/3 border-r flex flex-col">
                            <div className="p-4 border-b">
                                <h3 className="font-bold mb-2">New Conversation</h3>
                                <select 
                                    className="w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-300 focus:ring focus:ring-indigo-200 focus:ring-opacity-50"
                                    onChange={(e) => startConversation(e.target.value)}
                                    value=""
                                >
                                    <option value="" disabled>Select a user...</option>
                                    {users.map(user => (
                                        <option key={user.id} value={user.id}>{user.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="flex-1 overflow-y-auto">
                                {conversations.map(conv => (
                                    <div 
                                        key={conv.id} 
                                        onClick={() => setActiveConversation(conv)}
                                        className={`p-4 border-b cursor-pointer hover:bg-gray-50 ${activeConversation?.id === conv.id ? 'bg-indigo-50' : ''}`}
                                    >
                                        <div className="flex items-center gap-2">
                                            <div className="font-bold">{conv.name}</div>
                                            {!conv.is_group && (
                                                <div className={`w-2 h-2 rounded-full ${onlineUsers.find(u => u.id === conv.other_user_id) ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                                            )}
                                        </div>
                                        <div className="text-sm text-gray-500 truncate">{conv.last_message || 'No messages yet'}</div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Chat Window */}
                        <div className="flex-1 flex flex-col">
                            {activeConversation ? (
                                <>
                                    <div className="p-4 border-b bg-gray-50 flex items-center justify-between">
                                        <div className="font-bold">{activeConversation.name}</div>
                                        {!activeConversation.is_group && (
                                            <div className="flex items-center gap-2 text-sm">
                                                <div className={`w-2 h-2 rounded-full ${onlineUsers.find(u => u.id === activeConversation.other_user_id) ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                                                <span className="text-gray-500">
                                                    {onlineUsers.find(u => u.id === activeConversation.other_user_id) ? 'Online' : 'Offline'}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex-1 overflow-y-auto p-4 space-y-4">
                                        {messages.map(msg => (
                                            <div key={msg.id} className={`flex ${msg.user.id === auth.user.id ? 'justify-end' : 'justify-start'}`}>
                                                <div className={`max-w-xs px-4 py-2 rounded-lg ${msg.user.id === auth.user.id ? 'bg-indigo-600 text-white' : 'bg-gray-200 text-gray-800'}`}>
                                                    <div className="text-xs opacity-75 mb-1">{msg.user.name}</div>
                                                    <div>{msg.body}</div>
                                                </div>
                                            </div>
                                        ))}
                                        <div ref={messagesEndRef} />
                                    </div>
                                    <form onSubmit={sendMessage} className="p-4 border-t flex gap-2">
                                        <input 
                                            type="text" 
                                            value={newMessage}
                                            onChange={(e) => setNewMessage(e.target.value)}
                                            placeholder="Type a message..."
                                            className="flex-1 rounded-md border-gray-300 shadow-sm focus:border-indigo-300 focus:ring focus:ring-indigo-200 focus:ring-opacity-50"
                                        />
                                        <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 transition">
                                            Send
                                        </button>
                                    </form>
                                </>
                            ) : (
                                <div className="flex-1 flex items-center justify-center text-gray-500">
                                    Select a conversation to start chatting
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
