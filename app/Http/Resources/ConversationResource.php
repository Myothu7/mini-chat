<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ConversationResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $otherUser = $this->is_group 
            ? null 
            : $this->users->where('id', '!=', $request->user()->id)->first();

        return [
            'id' => $this->id,
            'name' => $this->is_group ? $this->name : ($otherUser?->name ?? 'Unknown User'),
            'other_user_id' => $otherUser?->id,
            'is_group' => $this->is_group,
            'last_message_at' => $this->last_message_at,
            'users' => $this->whenLoaded('users'),
            'last_message' => $this->messages()->latest()->first()?->body ?? null,
        ];
    }
}
