import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from './api.js'
import { countsOf, parsePostRef, setCommentCount, syncPost, toggleLike } from './posts.js'

vi.mock('./api.js', () => ({ default: { likePost: vi.fn() } }))

const post = { type: 'review', id: 1, likeCount: 2, likedByMe: false, commentCount: 3 }

describe('posts', () => {
  beforeEach(() => syncPost(post))

  it('curtir muda na hora e fica com a contagem do servidor', async () => {
    let answer
    api.likePost.mockReturnValueOnce(new Promise(resolve => { answer = resolve }))
    const done = toggleLike(post)
    expect(countsOf(post)).toEqual({ likeCount: 3, likedByMe: true, commentCount: 3 })
    answer({ liked: true, likeCount: 5 })
    await done
    expect(countsOf(post).likeCount).toBe(5)
  })

  it('erro ao curtir volta ao que era', async () => {
    api.likePost.mockRejectedValueOnce(new Error('sem rede'))
    await expect(toggleLike(post)).rejects.toThrow('sem rede')
    expect(countsOf(post)).toEqual({ likeCount: 2, likedByMe: false, commentCount: 3 })
  })

  it('tipos diferentes com o mesmo id não se misturam', () => {
    setCommentCount({ type: 'list', id: 1 }, 9)
    expect(countsOf(post).commentCount).toBe(3)
  })

  it('lê a referência do link e recusa o resto', () => {
    expect(parsePostRef('update-12')).toEqual({ type: 'update', id: 12 })
    for (const bad of ['added-1', 'review-', 'review-1x', undefined]) expect(parsePostRef(bad)).toBeNull()
  })
})
