# docker compose exec -T app php -r '
# $password = bin2hex(random_bytes(12));
# $hash = password_hash($password, PASSWORD_BCRYPT, ["cost" => 12]);
# 
# echo "Password: " . $password . PHP_EOL;
# echo "Hash: " . $hash . PHP_EOL;
# echo "Hash length: " . strlen($hash) . PHP_EOL;
# echo "Verified: " . (password_verify($password, $hash) ? "YES" : "NO") . PHP_EOL;
# '
Password: cb0870050caa213e42c5ce74
Hash: $2y$12$wSyGuA/Olnq5Aq.wieO.GOXleUQwtuCiRw51f0/ttZF6Ia5dVt0U6
Hash length: 60
Verified: YES





INSERT INTO public.users (
    name,
    email,
    password,
    role,
    status,
    email_verified_at,
    created_at,
    updated_at
)
VALUES (
    'System Administrator',
    'admin@smartattendance.com',
    'PASTE_YOUR_BCRYPT_HASH_HERE',
    'admin',
    'active',
    NOW(),
    NOW(),
    NOW()
)
ON CONFLICT (email) DO NOTHING
RETURNING id, name, email, role, status;






SELECT id, name, email, role, status
FROM public.users
WHERE role = 'admin';