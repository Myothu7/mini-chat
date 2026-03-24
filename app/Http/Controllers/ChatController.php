<?php

namespace App\Http\Controllers;

use App\Events\MessageSent;
use App\Http\Resources\ConversationResource;
use App\Http\Resources\MessageResource;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;

class ChatController extends Controller
{
    public function index()
    {
        return Inertia::render('Chat/Index', [
            'users' => User::where('id', '!=', auth()->id())->get(['id', 'name']),
        ]);
    }

    public function getConversations(Request $request)
    {
        $conversations = $request->user()->conversations()->with(['users', 'messages'])->latest('last_message_at')->get();
        return ConversationResource::collection($conversations);
    }

    public function getMessages(Conversation $conversation)
    {
        // Ensure user belongs to conversation
        if (!$conversation->users()->where('user_id', auth()->id())->exists()) {
            abort(403);
        }

        $messages = $conversation->messages()->with('user')->oldest()->get();
        return MessageResource::collection($messages);
    }

    public function sendMessage(Request $request, Conversation $conversation)
    {
        $request->validate(['body' => 'required|string']);

        if (!$conversation->users()->where('user_id', auth()->id())->exists()) {
            abort(403);
        }

        $message = $conversation->messages()->create([
            'user_id' => auth()->id(),
            'body' => $request->body,
        ]);

        $conversation->update(['last_message_at' => now()]);

        broadcast(new MessageSent($message))->toOthers();

        return new MessageResource($message);
    }

    public function createConversation(Request $request)
    {
        $request->validate([
            'user_id' => 'required|exists:users,id',
        ]);

        // Find existing 1:1 conversation
        $conversation = $request->user()->conversations()
            ->where('is_group', false)
            ->whereHas('users', function($q) use ($request) {
                $q->where('user_id', $request->user_id);
            })
            ->first();

        if (!$conversation) {
            $conversation = Conversation::create(['is_group' => false]);
            $conversation->users()->attach([auth()->id(), $request->user_id]);
        }

        return new ConversationResource($conversation);
    }
}
