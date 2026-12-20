<?php

use App\Models\Inquiry;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('guests cannot read inquiries', function () {
    $this->get(route('admin.inquiries.index'))->assertRedirect(route('login'));
});

test('signed-in users see inquiries filtered by status', function () {
    Inquiry::factory()->create(['name' => 'Otvorená Nová']);
    Inquiry::factory()->handled()->create(['name' => 'Vybavená Stará']);

    $this->actingAs(User::factory()->create())
        ->get(route('admin.inquiries.index', ['filter' => ['status' => 'open']]))
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/inquiries/index')
            ->has('inquiries', 1)
            ->where('inquiries.0.name', 'Otvorená Nová'));
});

test('an inquiry can be marked handled and reopened', function () {
    $inquiry = Inquiry::factory()->create();
    $user = User::factory()->create();

    $this->actingAs($user)->patch(route('admin.inquiries.update', $inquiry), ['value' => true]);
    expect($inquiry->refresh()->handled_at)->not->toBeNull();

    $this->actingAs($user)->patch(route('admin.inquiries.update', $inquiry), ['value' => false]);
    expect($inquiry->refresh()->handled_at)->toBeNull();
});

test('inquiries are searched by name, email and venue', function () {
    Inquiry::factory()->create(['name' => 'Anna Kováčová', 'email' => 'anna@example.com', 'venue' => 'Kaštieľ']);
    Inquiry::factory()->create(['name' => 'Peter Malý', 'email' => 'peter@example.com', 'venue' => 'Mlyn Zlatno']);
    $user = User::factory()->create();

    foreach (['Kováč', 'peter@', 'zlatno'] as $term) {
        $this->actingAs($user)
            ->get(route('admin.inquiries.index', ['filter' => ['search' => $term]]))
            ->assertInertia(fn (Assert $page) => $page->has('inquiries', 1));
    }

    $this->actingAs($user)
        ->get(route('admin.inquiries.index', ['filter' => ['search' => 'nikto']]))
        ->assertInertia(fn (Assert $page) => $page->has('inquiries', 0));
});

test('an inquiry search containing a comma is matched literally', function () {
    Inquiry::factory()->create(['name' => 'Anna Kováčová', 'venue' => 'Mlyn, Zlatno']);
    Inquiry::factory()->create(['name' => 'Peter Malý', 'venue' => 'Zlatno']);

    $this->actingAs(User::factory()->create())
        ->get(route('admin.inquiries.index', ['filter' => ['search' => 'Mlyn, Zlatno']]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('inquiries', 1)
            ->where('inquiries.0.name', 'Anna Kováčová'));
});

test('inquiries can be sorted by name', function () {
    Inquiry::factory()->create(['name' => 'Beáta']);
    Inquiry::factory()->create(['name' => 'Adam']);

    $this->actingAs(User::factory()->create())
        ->get(route('admin.inquiries.index', ['sort' => 'name']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('inquiries.0.name', 'Adam')
            ->where('inquiries.1.name', 'Beáta'));

    $this->actingAs(User::factory()->create())
        ->get(route('admin.inquiries.index', ['sort' => '-name']))
        ->assertInertia(fn (Assert $page) => $page->where('inquiries.0.name', 'Beáta'));
});
