<?php

namespace App\Data\Admin;

use App\Models\User;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/**
 * One admin account in the user list.
 */
#[TypeScript]
class UserRowData extends Data
{
    public function __construct(
        public int $id,
        public string $name,
        public string $email,
        public bool $isCurrent,
        public string $createdAt,
    ) {}

    public static function fromUser(User $user, int $currentUserId): self
    {
        return new self(
            id: $user->id,
            name: $user->name,
            email: $user->email,
            isCurrent: $user->id === $currentUserId,
            createdAt: $user->created_at->format('d.m.Y'),
        );
    }
}
