<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        User::factory(4)->create();
        User::factory()->create([
            'name' => 'Myo Min Thu',
            'email' => 'myo@gmail.com',
        ]);
    }
}
